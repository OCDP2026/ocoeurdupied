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
import { getTeamPeriod } from '@/lib/team-workspace.functions';
import { downloadTeamBlob, exportTeamPdf, exportTeamExcel } from '@/lib/team-exports';
import { PatientCheckout } from './patient-checkout';

type Booking = Awaited<ReturnType<typeof getMonthlyBookings>>[number];
type Audit = { id: string; action: string; actor_name: string; created_at: string; old_start: string | null; new_start: string | null;change_reason:string|null };
const date = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", dateStyle: "short", timeStyle: "short" });
const euros = (cents: number) => (cents / 100).toLocaleString("fr-BE", { style: "currency", currency: "EUR" });

export function BookingHistory({ bookingId }: { bookingId: string }) {
  const [rows, setRows] = useState<Audit[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    supabase.from("booking_history").select("id,action,actor_name,created_at,old_start,new_start,change_reason")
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
      <p>{row.action} · <strong>{row.actor_name}</strong></p>{row.change_reason&&<p>Raison : {row.change_reason}</p>}
      <p className="text-sm text-muted-foreground">{date.format(new Date(row.created_at))}</p>
      {row.old_start && row.new_start && row.old_start !== row.new_start && <p className="text-sm">{date.format(new Date(row.old_start))} → {date.format(new Date(row.new_start))}</p>}
    </li>)}</ol>
  </div>;
}

export function TeamBookings({ selectedName }: { selectedName?: string | undefined } = {}) {
  const load = useServerFn(getTeamPeriod);
  const [month] = useState(() => new Intl.DateTimeFormat("fr-CA", { year: "numeric", month: "2-digit", timeZone: "Europe/Brussels" }).format(new Date()));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [accounts, setAccounts] = useState<Record<string, AccountValues>>({});
  
  const [from,setFrom]=useState(`${month}-01`);
  const [until,setUntil]=useState(new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).toLocaleDateString('en-CA'));
  const [selected,setSelected]=useState<string[]>([]);
  const [exporting,setExporting]=useState(false);
  const [importRows,setImportRows]=useState<{booking_id:string;amount_cents:number;commission_percent:number;rent_cents:number;charge_mode:'fixed'|'percentage';performed:boolean}[]>([]);
  const saveImport=useServerFn(saveBookingAccount);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const resultPeriod = await load({ data: { from, until, practitioners: selectedName ? [selectedName] : selected } });
      const rows = resultPeriod.bookings;
      const ids = rows.map(b => b.id);
      const result = ids.length ? await supabase.from("booking_accounts").select("*").in("booking_id", ids) : { data: [], error: null };
      if (result.error) throw new Error("Les prestations n’ont pas pu être chargées.");
      const values: Record<string, AccountValues> = {};
      for (const row of rows) values[row.id] = defaultAccount(row.location);
      for (const account of result.data ?? []) values[account.booking_id] = { amount_cents: account.amount_cents, charge_mode: account.charge_mode === "fixed" ? "fixed" : "percentage", commission_percent: Number(account.commission_percent), rent_cents: account.rent_cents, performed: account.performed };
      setBookings(rows); setAccounts(values);
    } catch (e) { setBookings([]); setAccounts({}); setError(e instanceof Error ? e.message : "Chargement impossible."); }
    finally { setLoading(false); }
  }, [load, from,until,selectedName,selected]);
  useEffect(() => { void refresh(); }, [refresh]);
  const shown = bookings.filter(b => !selectedName || b.practitioner.toLowerCase()===selectedName.toLowerCase());

  const completed = shown.filter(b => accounts[b.id]?.performed && b.status !== "cancelled");
  const total = completed.reduce((sum, b) => sum + (accounts[b.id]?.amount_cents ?? 0), 0);
  const charges = completed.reduce((sum, b) => sum + chargeCents(accounts[b.id] ?? defaultAccount(b.location)), 0);
  const headers=["Référence", "Date", "Patient", "Praticienne", "Lieu", "Situation", "Soin réalisé", "Montant EUR", "Commission ou loyer", "Pourcentage", "Charge EUR", "Solde EUR"];
  function exportRows() { return shown.map(b => {
      const a = accounts[b.id] ?? defaultAccount(b.location);
      return [b.id,date.format(new Date(b.starts_at)), `${b.last_name} ${b.first_name}`, b.practitioner, b.location, b.status === "cancelled" ? "Annulé" : "Prévu", a.performed ? "Oui" : "Non", (a.amount_cents / 100).toFixed(2), a.charge_mode === "fixed" ? "Loyer fixe" : "Commission", a.charge_mode === "fixed" ? "" : a.commission_percent, (chargeCents(a) / 100).toFixed(2), ((a.amount_cents - chargeCents(a)) / 100).toFixed(2)];
    }); }
  function download() { downloadTeamBlob(new Blob(['\uFEFF'+[headers,...exportRows()].map(line=>line.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),`prestations-${from}-${until}.csv`); }
  return <section className="billing-workspace grid gap-5" aria-labelledby="team-bookings-title">
    <h2 id="team-bookings-title">Facturation</h2>
    <div className="billing-filters">
      <div className="grid gap-1"><Label htmlFor="account-from">Du</Label><Input id="account-from" type="date" value={from} onChange={e=>setFrom(e.target.value)} /></div>
      <div className="grid gap-1"><Label htmlFor="account-until">Au (inclus)</Label><Input id="account-until" type="date" min={from} value={until} onChange={e=>setUntil(e.target.value)} /></div>
      {!selectedName && <fieldset className="flex flex-wrap gap-3"><legend>Praticiennes</legend>{['Peggy','Lucie','Sophie'].map(n=><label key={n} className="planning-person flex items-center gap-2" data-person={n.toLowerCase()}><input type="checkbox" checked={selected.includes(n)} onChange={e=>setSelected(e.target.checked?[...selected,n]:selected.filter(p=>p!==n))} />{n}</label>)}</fieldset>}
      <Button variant="medicalOutline" onClick={download} disabled={loading || !!error || !shown.length}><Download />CSV</Button>
      <Button variant="medicalOutline" disabled={exporting||loading||!!error||!shown.length} onClick={async()=>{setExporting(true);try{await exportTeamExcel(headers,exportRows(),`prestations-${from}-${until}.xlsx`);}catch{setError('Le téléchargement Excel a échoué.');}finally{setExporting(false);}}}><Download />Excel</Button>
      <Button variant="medicalOutline" disabled={exporting||loading||!!error||!shown.length} onClick={async()=>{setExporting(true);try{await exportTeamPdf(`Facturation · ${from} au ${until}`,headers.filter((_,i)=>i!==0),exportRows().map(r=>r.slice(1)),`prestations-${from}-${until}.pdf`);}catch{setError('Le téléchargement PDF a échoué.');}finally{setExporting(false);}}}><Download />PDF</Button>
      <Label className="grid gap-2">Importer un tableau CSV ou Excel<Input type="file" accept=".csv,.xlsx" onChange={async e=>{
        const file=e.target.files?.[0];if(!file)return;setError('');setImportRows([]);
        try{
          let matrix:unknown[][]=[];
          if(file.name.toLowerCase().endsWith('.xlsx')){const {default:ExcelJS}=await import('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.load(await file.arrayBuffer());const sheet=wb.worksheets[0];if(!sheet)throw new Error();sheet.eachRow(row=>{matrix.push(Array.from({length:12},(_,i)=>row.getCell(i+1).value));});}
          else{const {default:Papa}=await import('papaparse');const parsed=Papa.parse<string[]>(await file.text(),{delimiter:';',skipEmptyLines:true});if(parsed.errors.length)throw new Error();matrix=parsed.data;}
          if(String(matrix[0]?.[0]).replace(/^\uFEFF/,'')!=='Référence')throw new Error();
          const values=matrix.slice(1).map(r=>{const id=String(r[0]);if(!shown.some(b=>b.id===id))throw new Error();const numeric=(v:unknown)=>{const n=Number(String(v).replace(',','.'));if(!Number.isFinite(n)||n<0)throw new Error();return n;};const mode=r[8]==='Loyer fixe'?'fixed' as const:'percentage' as const;const amount=Math.round(numeric(r[7])*100);const rate=mode==='fixed'?0:numeric(r[9]);if(rate>100||amount>10000000)throw new Error();return {booking_id:id,amount_cents:amount,commission_percent:rate,rent_cents:mode==='fixed'?Math.round(numeric(r[10])*100):0,charge_mode:mode,performed:r[6]==='Oui'};});
          if(new Set(values.map(v=>v.booking_id)).size!==values.length)throw new Error();setImportRows(values);
        }catch{setError('Import refusé : utilisez un tableau exporté depuis cette période, avec des références et montants valides.');}
        e.target.value='';
      }} /></Label>
      {!!importRows.length&&<div className="grid gap-3"><p>{importRows.length} prestations à importer. Les réservations et les agendas ne seront pas modifiés.</p><Button variant="medical" disabled={exporting} onClick={async()=>{setExporting(true);let done=0;try{for(const row of importRows){await saveImport({data:row});done++;}setImportRows([]);await refresh();}catch{setError(`${done} prestations enregistrées. Import interrompu : vérifiez votre accès avant de reprendre.`);setImportRows(prev=>prev.slice(done));}finally{setExporting(false);}}}>Confirmer l’import des montants</Button><Button variant="medicalOutline" onClick={()=>setImportRows([])}>Annuler l’import</Button></div>}
    </div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {loading ? <p>Chargement…</p> : <>
      <p className="billing-totals">Soins réalisés : <strong>{euros(total)}</strong> · Commissions / loyer : <strong>{euros(charges)}</strong> · Solde : <strong>{euros(total - charges)}</strong></p>
      <div className="billing-list"><table className="w-full text-left text-sm"><thead className="bg-muted"><tr>{["Rendez-vous", "Patient", "Praticienne", "Montant du soin", "Commission / loyer", "Charge", "Réalisé", "Actions"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>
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
  const [checkout,setCheckout]=useState(false);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return <>
    <tr className="planning-account border-b border-border align-top" data-person={b.practitioner.toLowerCase()}>
      <td data-label="Rendez-vous" className="p-3">{date.format(new Date(b.starts_at))}<span className="block capitalize">{b.location}</span>{b.status === "cancelled" && <strong>Annulé</strong>}</td>
      <td data-label="Patient" className="p-3">{b.last_name} {b.first_name}<Button asChild variant="link" className="block px-0"><Link to="/anamnese/$bookingId" params={{ bookingId: b.id }}>Anamnèse podologique</Link></Button><Button variant="medicalOutline" onClick={()=>setCheckout(!checkout)} aria-expanded={checkout}>Encaissement / Documents</Button></td><td data-label="Praticienne" className="p-3">{b.practitioner}</td>
      <td data-label="Montant du soin" className="p-3"><Input aria-label={`Montant pour ${b.last_name}`} type="number" min="0" step="0.01" className="w-28" value={draft.amount_cents / 100} onChange={e => setDraft({ ...draft, amount_cents: Math.round(Number(e.target.value) * 100) })} />€</td>
      <td data-label="Commission / loyer" className="grid gap-2 p-3"><select aria-label={`Commission ou loyer pour ${b.last_name}`} className="rounded-md border border-input bg-background p-2 text-foreground" value={draft.charge_mode} onChange={e => setDraft({ ...draft, charge_mode: e.target.value === "fixed" ? "fixed" : "percentage" })}><option value="percentage">Commission (%)</option><option value="fixed">Loyer fixe (€)</option></select><Input aria-label={`Taux ou loyer pour ${b.last_name}`} type="number" min="0" max={draft.charge_mode === "percentage" ? 100 : undefined} step="0.01" value={draft.charge_mode === "percentage" ? draft.commission_percent : draft.rent_cents / 100} onChange={e => setDraft({ ...draft, ...(draft.charge_mode === "percentage" ? { commission_percent: Number(e.target.value) } : { rent_cents: Math.round(Number(e.target.value) * 100) }) })} /></td>
      <td data-label="Charge" className="p-3 whitespace-nowrap">{euros(chargeCents(draft))}</td>
      <td data-label="Soin réalisé" className="p-3"><input aria-label={`Soin réalisé pour ${b.last_name}`} type="checkbox" disabled={b.status === "cancelled"} checked={draft.performed} onChange={e => setDraft({ ...draft, performed: e.target.checked })} /></td>
      <td data-label="Actions" className="p-3"><div className="flex gap-2"><Button size="icon" variant="medical" title="Enregistrer les montants" aria-label={`Enregistrer pour ${b.last_name}`} disabled={busy} onClick={async () => {
        setBusy(true); setMessage("");
        try { await save({ data: { booking_id: b.id, ...draft } }); onSaved(draft); setVersion(v => v + 1); setMessage("Enregistré."); }
        catch (e) { setMessage(e instanceof Error ? e.message : "Enregistrement impossible."); }
        finally { setBusy(false); }
      }}><Save /></Button><Button size="icon" variant="medicalOutline" title="Historique" aria-label={`Historique pour ${b.last_name}`} aria-expanded={history} onClick={() => setHistory(!history)}><History /></Button></div>{message && <p role="status" className="mt-2">{message}</p>}</td>
    </tr>
    {checkout&&<tr className="billing-expanded"><td colSpan={8} className="p-3"><PatientCheckout bookingId={b.id} location={b.location} practitioner={b.practitioner}/></td></tr>}
    {history && <tr><td colSpan={8} className="p-3"><BookingHistory key={version} bookingId={b.id} /></td></tr>}
  </>;
}