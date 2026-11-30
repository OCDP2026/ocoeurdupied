import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { createCompletedCareAccount } from "@/lib/team-accounts.functions";
import { brusselsToUtc, timeToMinutes } from "@/lib/booking-rules";
import { defaultAccount } from "@/lib/accounting";
import { formatUserErrorMessage } from "@/lib/user-error-message";

type Practitioner = "Peggy" | "Lucie" | "Sophie";
type PaymentMethod = "cash" | "payconiq" | "transfer" | "invoice";

export function TeamForgottenCare({ selectedName, adminView, onSaved }: {
  selectedName?: string | undefined;
  adminView: boolean;
  onSaved: () => void;
}) {
  const create = useServerFn(createCompletedCareAccount);
  const [open, setOpen] = useState(false);
  const [practitioner, setPractitioner] = useState<Practitioner>(selectedName === "Lucie" || selectedName === "Sophie" ? selectedName : "Peggy");
  const [dayTime, setDayTime] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState<"cabinet" | "domicile">("cabinet");
  const [address, setAddress] = useState("");
  const [amount, setAmount] = useState(50);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const max = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date(Date.now() - 60000)).replace(" ", "T");
  const fixedPractitioner = selectedName === "Peggy" || selectedName === "Lucie" || selectedName === "Sophie" ? selectedName : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    const [day, time] = dayTime.split("T");
    if (!day || !time) { setError("Choisissez la date et l’heure du soin."); return; }
    setBusy(true);
    try {
      const starts = new Date(brusselsToUtc(day, timeToMinutes(time))).toISOString();
      await create({ data: {
        practitioner: fixedPractitioner ?? practitioner,
        location,
        starts,
        firstName,
        lastName,
        birthDate,
        address: location === "domicile" ? address : "",
        phone,
        email,
        amount_cents: Math.round(amount * 100),
        payment_method: method,
      } });
      setMessage("Soin oublié ajouté à Ma compta. Aucun e-mail envoyé et aucun événement Google créé.");
      setDayTime(""); setFirstName(""); setLastName(""); setBirthDate(""); setPhone(""); setEmail(""); setAddress("");
      onSaved();
    } catch (cause) {
      setError(formatUserErrorMessage(cause, "Le soin oublié n’a pas pu être ajouté."));
    } finally {
      setBusy(false);
    }
  }

  return <section className="forgotten-care" aria-label="Ajouter un soin oublié">
    {!open ? <Button type="button" variant="medical" onClick={() => { setOpen(true); setError(""); setMessage(""); }}>+ Ajouter un RDV oublié</Button> : <>
      <div className="forgotten-care-head"><div><h3>Ajouter un soin déjà réalisé</h3><p>Pour un soin passé oublié dans l’agenda. Aucun e-mail et aucun événement Google.</p></div><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Fermer</Button></div>
      <form className="forgotten-care-form" onSubmit={event => void submit(event)}>
        {!fixedPractitioner && adminView && <Label>Praticienne<select className="input" value={practitioner} onChange={event => setPractitioner(event.target.value as Practitioner)}><option>Peggy</option><option>Lucie</option><option>Sophie</option></select></Label>}
        <Label>Date et heure du soin<Input required type="datetime-local" max={max} value={dayTime} onChange={event => setDayTime(event.target.value)} /></Label>
        <Label>Prénom<Input required autoComplete="off" value={firstName} onChange={event => setFirstName(event.target.value)} /></Label>
        <Label>Nom<Input required autoComplete="off" value={lastName} onChange={event => setLastName(event.target.value)} /></Label>
        <Label>Date de naissance<Input required type="date" max="9999-12-31" value={birthDate} onChange={event => setBirthDate(event.target.value)} /></Label>
        <Label>Téléphone (facultatif)<Input type="tel" value={phone} onChange={event => setPhone(event.target.value)} /></Label>
        <Label>E-mail (facultatif)<Input type="email" value={email} onChange={event => setEmail(event.target.value)} /></Label>
        <Label>Lieu<select className="input" value={location} onChange={event => { const value = event.target.value === "domicile" ? "domicile" : "cabinet"; setLocation(value); setAmount(defaultAccount(value).amount_cents / 100); }}><option value="cabinet">Au cabinet</option><option value="domicile">À domicile</option></select></Label>
        {location === "domicile" && <Label className="forgotten-care-wide">Adresse complète du soin<Input required value={address} onChange={event => setAddress(event.target.value)} placeholder="Rue, numéro, code postal et commune" /></Label>}
        <Label>Montant encaissé (€)<Input required type="number" min="0" step="0.01" value={amount} onChange={event => setAmount(Number(event.target.value))} /></Label>
        <Label>Encaissement<select className="input" value={method} onChange={event => setMethod(event.target.value as PaymentMethod)}><option value="cash">Espèces</option><option value="payconiq">Bancontact / QR / en ligne</option><option value="transfer">Virement</option><option value="invoice">Facture</option></select></Label>
        <p className="forgotten-care-wide">Commission de 20 % calculée automatiquement. Vous pourrez la modifier dans la carte du soin.</p>
        {error && <p role="alert" className="forgotten-care-wide text-destructive">{error}</p>}
        <Button className="forgotten-care-wide" type="submit" variant="medical" disabled={busy}>{busy ? "Ajout en cours…" : "Enregistrer le soin oublié"}</Button>
      </form>
    </>}
    {message && <p role="status" className="accounting-success">{message}</p>}
  </section>;
}
