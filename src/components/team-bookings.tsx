import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Download, History, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMonthlyBookings, saveBookingAccount } from "@/lib/team-accounts.functions";
import { chargeCents, csvCell, defaultAccount, type AccountValues } from "@/lib/accounting";

type Booking = Awaited<ReturnType<typeof getMonthlyBookings>>[number];
type Audit = { id: string; action: string; actor_name: string; created_at: string; old_start: string | null; new_start: string | null };
const date = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", dateStyle: "short", timeStyle: "short" });
const euros = (cents: number) => (cents / 100).toLocaleString("fr-BE", { style: "currency", currency: "EUR" });

export function BookingHistory({ bookingId }: { bookingId: string }) {
  const [rows, setRows] = useState<Audit[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    supabase.from("booking_history").select("id,action,actor_name,created_at,old_start,new_start")
      .eq("booking_id", bookingId).order("created_at", { ascending: false }).then(({ data, error }) => {
        if (!active) return;
        if (error) setError("L’historique n’a pas pu être chargé.");
        else setRows(data ?? []);
      });
    return () => { active = false; };
  }, [bookingId]);
  return <div className="grid gap-3 py-3" aria-label="Historique du rendez-vous">
    <h3 className="font-semibold">Historique du rendez-vous</h3>
    {error && <p role="alert">{error}</p>}
    {!error && rows.length === 0 && <p>Aucune action enregistrée depuis la mise en place de l’historique.</p>}
    <ol className="grid gap-3">{rows.map(row => <li key={row.id} className="border-l-2 border-border pl-3">
      <p>{row.action} · <strong>{row.actor_name}</strong></p>
      <p className="text-sm text-muted-foreground">{date.format(new Date(row.created_at))}</p>
      {row.old_start && row.new_start && row.old_start !== row.new_start && <p className="text-sm">{date.format(new Date(row.old_start))} → {date.format(new Date(row.new_start))}</p>}
    </li>)}</ol>
  </div>;
}

export function TeamBookings() {
  const load = useServerFn(getMonthlyBookings);
  const [month, setMonth] = useState(() => new Intl.DateTimeFormat("fr-CA", { year: "numeric", month: "2-digit", timeZone: "Europe/Brussels" }).format(new Date()));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [accounts, setAccounts] = useState<Record<string, AccountValues>>({});
  const [practitioner, setPractitioner] = useState("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const rows = await load({ data: { month } });
      const ids = rows.map(b => b.id);
      const result = ids.length ? await supabase.from("booking_accounts").select("*").in("booking_id", ids) : { data: [], error: null };
      if (result.error) throw new Error("Les prestations n’ont pas pu être chargées.");
      const values: Record<string, AccountValues> = {};
      for (const row of rows) values[row.id] = defaultAccount(row.location);
      for (const account of result.data ?? []) values[account.booking_id] = { amount_cents: account.amount_cents, charge_mode: account.charge_mode === "fixed" ? "fixed" : "percentage", commission_percent: Number(account.commission_percent), rent_cents: account.rent_cents, performed: account.performed };
      setBookings(rows); setAccounts(values);
    } catch (e) { setBookings([]); setAccounts({}); setError(e instanceof Error ? e.message : "Chargement impossible."); }
    finally { setLoading(false); }
  }, [load, month]);
  useEffect(() => { void refresh(); }, [refresh]);
  const shown = bookings.filter(b => practitioner === "all" || b.practitioner === practitioner);
  const names = useMemo(() => [...new Set(bookings.map(b => b.practitioner))], [bookings]);
  const completed = shown.filter(b => accounts[b.id]?.performed && b.status !== "cancelled");
  const total = completed.reduce((sum, b) => sum + (accounts[b.id]?.amount_cents ?? 0), 0);
  const charges = completed.reduce((sum, b) => sum + chargeCents(accounts[b.id] ?? defaultAccount(b.location)), 0);
  function download() {
    const lines = [["Date", "Patient", "Praticienne", "Lieu", "Situation", "Soin réalisé", "Montant EUR", "Commission ou loyer", "Pourcentage", "Charge EUR", "Solde EUR"], ...shown.map(b => {
      const a = accounts[b.id] ?? defaultAccount(b.location);
      return [date.format(new Date(b.starts_at)), `${b.last_name} ${b.first_name}`, b.practitioner, b.location, b.status === "cancelled" ? "Annulé" : "Prévu", a.performed ? "Oui" : "Non", (a.amount_cents / 100).toFixed(2), a.charge_mode === "fixed" ? "Loyer fixe" : "Commission", a.charge_mode === "fixed" ? "" : a.commission_percent, (chargeCents(a) / 100).toFixed(2), ((a.amount_cents - chargeCents(a)) / 100).toFixed(2)];
    })];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.map(line => line.map(csvCell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `prestations-${month}.csv`; link.click(); URL.revokeObjectURL(url);
  }
  return <section className="grid gap-5" aria-labelledby="team-bookings-title">
    <h2 id="team-bookings-title">Rendez-vous et prestations du mois</h2>
    <div className="flex flex-wrap items-end gap-3">
      <div className="grid gap-1"><Label htmlFor="account-month">Mois</Label><Input id="account-month" type="month" value={month} onChange={e => { if (e.target.value) setMonth(e.target.value); }} /></div>
      <div className="grid gap-1"><Label htmlFor="account-practitioner">Praticienne</Label><select id="account-practitioner" className="rounded-md border border-input bg-background p-2 text-foreground" value={practitioner} onChange={e => setPractitioner(e.target.value)}><option value="all">Toutes mes prestations accessibles</option>{names.map(name => <option key={name}>{name}</option>)}</select></div>
      <Button variant="medicalOutline" onClick={download} disabled={loading || !!error || shown.length === 0}><Download />Télécharger le mois</Button>
    </div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {loading ? <p>Chargement…</p> : <>
      <p>Soins réalisés : <strong>{euros(total)}</strong> · Commissions / loyer : <strong>{euros(charges)}</strong> · Solde : <strong>{euros(total - charges)}</strong></p>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted"><tr>{["Rendez-vous", "Patient", "Praticienne", "Montant du soin", "Commission / loyer", "Charge", "Réalisé", "Actions"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>
        {!shown.length && <tr><td className="p-3" colSpan={8}>Aucun rendez-vous accessible pour ce mois.</td></tr>}
        {shown.map(b => <AccountRow key={`${month}-${b.id}`} booking={b} value={accounts[b.id] ?? defaultAccount(b.location)} onSaved={a => setAccounts(prev => ({ ...prev, [b.id]: a }))} />)}
      </tbody></table></div>
    </>}
  </section>;
}

function AccountRow({ booking: b, value, onSaved }: { booking: Booking; value: AccountValues; onSaved: (a: AccountValues) => void }) {
  const save = useServerFn(saveBookingAccount);
  const [draft, setDraft] = useState(value);
  const [history, setHistory] = useState(false);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return <>
    <tr className="border-b border-border align-top">
      <td className="p-3">{date.format(new Date(b.starts_at))}<span className="block capitalize">{b.location}</span>{b.status === "cancelled" && <strong>Annulé</strong>}</td>
      <td className="p-3">{b.last_name} {b.first_name}<Button asChild variant="link" className="block px-0"><Link to="/anamnese/$bookingId" params={{ bookingId: b.id }}>Anamnèse</Link></Button></td><td className="p-3">{b.practitioner}</td>
      <td className="p-3"><Input aria-label={`Montant pour ${b.last_name}`} type="number" min="0" step="0.01" className="w-28" value={draft.amount_cents / 100} onChange={e => setDraft({ ...draft, amount_cents: Math.round(Number(e.target.value) * 100) })} />€</td>
      <td className="grid gap-2 p-3"><select aria-label={`Commission ou loyer pour ${b.last_name}`} className="rounded-md border border-input bg-background p-2 text-foreground" value={draft.charge_mode} onChange={e => setDraft({ ...draft, charge_mode: e.target.value === "fixed" ? "fixed" : "percentage" })}><option value="percentage">Commission (%)</option><option value="fixed">Loyer fixe (€)</option></select><Input aria-label={`Taux ou loyer pour ${b.last_name}`} type="number" min="0" max={draft.charge_mode === "percentage" ? 100 : undefined} step="0.01" value={draft.charge_mode === "percentage" ? draft.commission_percent : draft.rent_cents / 100} onChange={e => setDraft({ ...draft, ...(draft.charge_mode === "percentage" ? { commission_percent: Number(e.target.value) } : { rent_cents: Math.round(Number(e.target.value) * 100) }) })} /></td>
      <td className="p-3 whitespace-nowrap">{euros(chargeCents(draft))}</td>
      <td className="p-3"><input aria-label={`Soin réalisé pour ${b.last_name}`} type="checkbox" disabled={b.status === "cancelled"} checked={draft.performed} onChange={e => setDraft({ ...draft, performed: e.target.checked })} /></td>
      <td className="p-3"><div className="flex gap-2"><Button size="icon" variant="medical" title="Enregistrer les montants" aria-label={`Enregistrer pour ${b.last_name}`} disabled={busy} onClick={async () => {
        setBusy(true); setMessage("");
        try { await save({ data: { booking_id: b.id, ...draft } }); onSaved(draft); setVersion(v => v + 1); setMessage("Enregistré."); }
        catch (e) { setMessage(e instanceof Error ? e.message : "Enregistrement impossible."); }
        finally { setBusy(false); }
      }}><Save /></Button><Button size="icon" variant="medicalOutline" title="Historique" aria-label={`Historique pour ${b.last_name}`} aria-expanded={history} onClick={() => setHistory(!history)}><History /></Button></div>{message && <p role="status" className="mt-2">{message}</p>}</td>
    </tr>
    {history && <tr><td colSpan={8} className="p-3"><BookingHistory key={version} bookingId={b.id} /></td></tr>}
  </>;
}