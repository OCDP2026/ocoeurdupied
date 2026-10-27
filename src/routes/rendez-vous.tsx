import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageMeta } from "@/lib/site-content";
import { createBooking, getOpenWeekdays, getSlots } from "@/lib/booking.functions";
import { BASE_CARE, careDuration, careExtras, formatTime, practitioners, referralOptions, upcomingDates, type PractitionerId } from "@/lib/booking-rules";

export const Route = createFileRoute("/rendez-vous")({
  head: () => pageMeta("Prendre rendez-vous en ligne — Ô Cœur du Pied", "Réservez votre soin de pédicure médicale en ligne : choisissez votre praticienne et un créneau libre, au cabinet à Meise ou à domicile."),
  component: Booking,
});

const dayFmt = new Intl.DateTimeFormat("fr-BE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function Booking() {
  const fetchSlots = useServerFn(getSlots);
  const fetchWeekdays = useServerFn(getOpenWeekdays);
  const book = useServerFn(createBooking);

  const [location, setLocation] = useState<"cabinet" | "domicile">("cabinet");
  const [extras, setExtras] = useState<string[]>([]);
  const [practitioner, setPractitioner] = useState<PractitionerId | null>(null);
  const [openDays, setOpenDays] = useState<number[] | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<number[] | null>(null);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [form, setForm] = useState({ firstName: "", lastName: "", birthDate: "", address: "", phone: "", email: "", referral: "", referralOther: "", notes: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => { fetchWeekdays().then(setOpenDays).catch(() => setOpenDays([1, 2, 3, 4, 5])); }, [fetchWeekdays]);
  const dates = useMemo(() => (openDays ? upcomingDates(Date.now()).filter((d) => openDays.includes(d.weekday)) : []), [openDays]);

  useEffect(() => {
    setStart(null);
    if (!practitioner || !date) { setSlots(null); return; }
    let live = true;
    setSlots(null); setSlotError(null);
    fetchSlots({ data: { date, practitioner, extras } }).then((r) => { if (live) { setSlots(r.slots); setSlotError(r.error); } });
    return () => { live = false; };
  }, [practitioner, date, extras, fetchSlots]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const complete = !!practitioner && start !== null && form.firstName.trim() && form.lastName.trim() && form.birthDate && form.address.trim().length >= 5 && /^[+0-9 ()./-]{8,20}$/.test(form.phone.trim()) && form.referral && (form.referral !== "Autre" || form.referralOther.trim().length > 1);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!complete || !practitioner || start === null || !date) return;
    setSending(true); setError(null);
    try {
      const r = await book({ data: { ...form, practitioner, location, extras, date, start, referral: form.referral as (typeof referralOptions)[number] } });
      if (r.ok) setDone(r.summary); else { setError(r.error); setDate(date); setStart(null); }
    } catch { setError("Vérifiez les champs : un renseignement semble incomplet ou invalide."); }
    setSending(false);
  }

  if (done) return <main><section className="page-intro"><div className="site-width"><p className="eyebrow">Rendez-vous confirmé</p><h1>Merci, c’est noté.</h1><p className="section-description">Votre rendez-vous : <strong>{done}</strong>. En cas d’empêchement, prévenez-nous au 0476 79 43 09.</p></div></section></main>;

  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Rendez-vous en ligne</p><h1>Choisissez votre praticienne<br />et votre créneau.</h1><p className="section-description">Seuls les créneaux encore libres sont affichés.</p></div></section>
    <form onSubmit={submit} className="site-width section-space booking-form">
      <fieldset className="booking-step"><legend>1. Votre soin</legend>
        <div className="booking-choices">{(["cabinet", "domicile"] as const).map((l) => <button type="button" key={l} className="booking-chip" aria-pressed={location === l} onClick={() => setLocation(l)}>{l === "cabinet" ? "Au cabinet (Meise)" : "À domicile"}</button>)}</div>
        <p className="booking-hint">{BASE_CARE.label} — {BASE_CARE.minutes} min. Ajoutez si besoin :</p>
        <div className="booking-checks">{careExtras.map((x) => <label key={x.id}><input type="checkbox" checked={extras.includes(x.id)} onChange={(e) => setExtras(e.target.checked ? [...extras, x.id] : extras.filter((i) => i !== x.id))} />{x.label} <span>+{x.minutes} min</span></label>)}</div>
        <p className="booking-hint">Durée estimée : <strong>{careDuration(extras)} min</strong></p>
      </fieldset>

      <fieldset className="booking-step"><legend>2. Votre praticienne</legend>
        <div className="booking-choices">{practitioners.map((p) => <button type="button" key={p.id} className="booking-chip" aria-pressed={practitioner === p.id} onClick={() => setPractitioner(p.id)}>{p.name}</button>)}</div>
      </fieldset>

      {practitioner && <fieldset className="booking-step"><legend>3. Date et heure</legend>
        <div className="booking-dates">{dates.map((d) => { const [y, m, dd] = d.date.split("-").map(Number); return <button type="button" key={d.date} className="booking-chip" aria-pressed={date === d.date} onClick={() => setDate(d.date)}>{dayFmt.format(new Date(Date.UTC(y, m - 1, dd)))}</button>; })}</div>
        {date && (slots === null ? <p className="booking-hint"><Loader2 className="inline animate-spin" size={16} /> Recherche des créneaux libres…</p>
          : slotError ? <p className="booking-error">{slotError}</p>
          : slots.length === 0 ? <p className="booking-hint">Aucun créneau libre ce jour-là. Essayez une autre date.</p>
          : <div className="booking-slots">{slots.map((s) => <button type="button" key={s} className="booking-chip" aria-pressed={start === s} onClick={() => setStart(s)}>{formatTime(s)}</button>)}</div>)}
      </fieldset>}

      {start !== null && <fieldset className="booking-step"><legend>4. Vos coordonnées</legend>
        <div className="booking-fields">
          <label>Prénom *<input required maxLength={80} value={form.firstName} onChange={set("firstName")} autoComplete="given-name" /></label>
          <label>Nom *<input required maxLength={80} value={form.lastName} onChange={set("lastName")} autoComplete="family-name" /></label>
          <label>Date de naissance *<input required type="date" value={form.birthDate} onChange={set("birthDate")} max={new Date().toISOString().slice(0, 10)} /></label>
          <label>Téléphone *<input required type="tel" maxLength={20} value={form.phone} onChange={set("phone")} autoComplete="tel" /></label>
          <label className="wide">Adresse complète *<input required maxLength={250} value={form.address} onChange={set("address")} autoComplete="street-address" placeholder="Rue, numéro, code postal, commune" /></label>
          <label className="wide">E-mail (facultatif)<input type="email" maxLength={255} value={form.email} onChange={set("email")} autoComplete="email" /></label>
          <label className="wide">Où avez-vous entendu parler de nous ? *<select required value={form.referral} onChange={set("referral")}><option value="">Sélectionnez…</option>{referralOptions.map((o) => <option key={o} value={o}>{o === "Autre" ? "Autre (précisez)" : o}</option>)}</select></label>
          {form.referral === "Autre" && <label className="wide">Précisez *<input required maxLength={200} value={form.referralOther} onChange={set("referralOther")} /></label>}
          <label className="wide">Remarque (facultatif)<textarea maxLength={1000} rows={3} value={form.notes} onChange={set("notes")} /></label>
        </div>
        {error && <p className="booking-error">{error}</p>}
        <Button type="submit" variant="medical" size="medical" disabled={!complete || sending}>{sending ? <Loader2 className="animate-spin" /> : <CalendarCheck />}Confirmer le rendez-vous</Button>
        {!complete && <p className="booking-hint">Tous les champs marqués * sont nécessaires pour confirmer.</p>}
      </fieldset>}
    </form>
  </main>;
}
