import { AddressSuggest } from './address-suggest';
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { IdentityStep } from './anamnesis/steps';
import { supabase } from "@/integrations/supabase/client";
import { newPatient, type Patient } from '@/lib/anamnesis/model';
import { createCompletedCareAccount } from '@/lib/team-accounts.functions';
import { searchTeamAppointments } from '@/lib/team-appointment-search.functions';
import { brusselsToUtc, timeToMinutes } from '@/lib/booking-rules';
import { defaultAccount } from '@/lib/accounting';
import { formatUserErrorMessage, parsePrefillAddress } from '@/lib/user-error-message';

type Practitioner = 'Peggy' | 'Lucie' | 'Sophie';
type PaymentMethod = 'cash' | 'payconiq' | 'transfer' | 'invoice';
type Match = Awaited<ReturnType<typeof searchTeamAppointments>>[number];

export function TeamForgottenCare({ selectedName, adminView, onSaved, open: controlledOpen, onOpenChange, hideTrigger = false }: {
  selectedName?: string | undefined; adminView: boolean; onSaved: (starts: string) => void;
  open?: boolean; onOpenChange?: (open: boolean) => void; hideTrigger?: boolean;
}) {
  const create = useServerFn(createCompletedCareAccount);
  const search = useServerFn(searchTeamAppointments);
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => { setInternalOpen(next); onOpenChange?.(next); };
  const [practitioner, setPractitioner] = useState<Practitioner>(selectedName === 'Lucie' || selectedName === 'Sophie' ? selectedName : 'Peggy');
  const [dayTime, setDayTime] = useState('');
  const [patient, setPatient] = useState(() => newPatient());
  const [selectedPatient, setSelectedPatient] = useState('');
  const [searchField, setSearchField] = useState('');
  const [matches, setMatches] = useState<Match[]>([]);
  const [searching, setSearching] = useState(false);
  const [location, setLocation] = useState<'cabinet' | 'domicile'>('cabinet');
  const [address, setAddress] = useState('');
  const [amount, setAmount] = useState(50);
  const [manualAmount, setManualAmount] = useState(false);
  useEffect(() => { if (!manualAmount) setAmount(defaultAccount(location, dayTime || undefined).amount_cents / 100); }, [dayTime, location, manualAmount]);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fixedPractitioner = selectedName === 'Peggy' || selectedName === 'Lucie' || selectedName === 'Sophie' ? selectedName : null;
  useEffect(() => {
    if (!open || searchField.trim().length < 2) { setMatches([]); return; }
    let active = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const rows = await search({ data: { query: searchField } });
        const seen = new Set<string>();
        const allowed = fixedPractitioner ?? practitioner;
        const suggestions = rows.filter(row => adminView || (row.related_practitioners ?? [row.practitioner.toLowerCase()]).includes(allowed.toLowerCase())).filter(row => {
          const key = `${row.last_name.toLowerCase()}|${row.first_name.toLowerCase()}|${row.birth_date}`;
          if (seen.has(key)) return false; seen.add(key); return true;
        }).slice(0, 8);
        if (active) setMatches(suggestions);
      } catch { if (active) setError('La recherche des patients est momentanément indisponible.'); }
      finally { if (active) setSearching(false); }
    }, 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [search, searchField, fixedPractitioner, practitioner, adminView, open]);
  function set<K extends keyof Patient>(key: K, value: Patient[K]) {
    setPatient(previous => ({ ...previous, [key]: value }));
    if (key === 'nom' || key === 'prenom' || key === 'naissance') { setSelectedPatient(''); setSearchField(String(value)); }
  }
  async function pick(row: Match) {
    let savedIdentity: Partial<Patient> = {};
    if(row.id.startsWith("patient-")){
      const saved=await supabase.from("team_patients").select("record").eq("id",row.id.slice(8)).single();
      if(saved.data) savedIdentity=saved.data.record as unknown as Partial<Patient>;
    }
    const addr = parsePrefillAddress({ bookingAddress: row.address, bookingLocation: 'domicile' });
    setPatient(previous => ({ ...previous, ...savedIdentity, visits:previous.visits, nom: row.last_name, prenom: row.first_name, naissance: row.birth_date, tel: row.phone, email: row.email ?? '', adresse: addr.street || row.address, cp: addr.postalCode, commune: addr.city, adresseInfo: row.access_notes ?? '' }));
    setAddress(row.address); setSelectedPatient(row.id); setMatches([]); setSearchField('');
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    const [day, time] = dayTime.split('T');
    if (!day || !time) { setError('Choisissez la date et l’heure du rendez-vous.'); return; }
    setBusy(true);
    try {
      const starts = new Date(brusselsToUtc(day, timeToMinutes(time))).toISOString();
      const result = await create({ data: {
        practitioner: fixedPractitioner ?? practitioner, location, starts,
        firstName: patient.prenom, lastName: patient.nom, birthDate: patient.naissance,
        address: location === 'domicile' ? address : '', phone: patient.tel, email: patient.email,
        amount_cents: Math.round(amount * 100), payment_method: method,
        identity: { nom: patient.nom, prenom: patient.prenom, naissance: patient.naissance, tel: patient.tel, email: patient.email, adresse: patient.adresse, cp: patient.cp, commune: patient.commune, adresseInfo: patient.adresseInfo, mutuelle: patient.mutuelle, responsable: patient.responsable, referral: patient.referral, referralOther: patient.referralOther },
      } });
      setMessage(result.identitySaved ? 'Rendez-vous ajouté à Ma compta et à l’agenda de la praticienne. Aucun e-mail envoyé.' : 'Rendez-vous ajouté à Ma compta et à l’agenda. Les coordonnées complémentaires restent à vérifier dans la fiche.');
      setDayTime(''); setPatient(newPatient()); setSelectedPatient(''); setAddress(''); setMatches([]);
      onSaved(starts);
    } catch (cause) { setError(formatUserErrorMessage(cause, 'Le rendez-vous oublié n’a pas pu être ajouté.')); }
    finally { setBusy(false); }
  }
  const formattedDate = dayTime ? new Date(dayTime).toLocaleString('fr-BE', { dateStyle: 'short', timeStyle: 'short' }) : '';
  if (hideTrigger && !open && !message) return null;
  return <section className="forgotten-care" aria-label="Ajouter un rendez-vous oublié">
    {!open ? (!hideTrigger && <Button type="button" variant="medical" onClick={() => { setOpen(true); setError(''); setMessage(''); }}>+ Ajouter un RDV oublié</Button>) : <>
      <div className="forgotten-care-head"><h3>Ajouter un RDV oublié</h3><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Fermer</Button></div>
      <form className="forgotten-care-form" onSubmit={event => void submit(event)}>
        {!fixedPractitioner && adminView && <Label>Praticienne<select className="input" value={practitioner} onChange={event => { const name = event.target.value; if (name === 'Peggy' || name === 'Lucie' || name === 'Sophie') setPractitioner(name); }}><option>Peggy</option><option>Lucie</option><option>Sophie</option></select></Label>}
        <Label>Date et heure du RDV<Input required type="datetime-local" value={dayTime} onChange={event => setDayTime(event.target.value)} /></Label>
        <div className="forgotten-care-wide grid gap-3">
          <h4 className="font-semibold">{selectedPatient ? 'Patient existant · coordonnées modifiables' : 'Encodage nouveau patient'}</h4>
          <IdentityStep p={patient} set={set} afterIdentityFields={<>
            {searching && <p role="status">Recherche des patients…</p>}
            {!!matches.length && <div role="listbox" aria-label="Patients déjà enregistrés" className="grid gap-2">{matches.map(row => <Button type="button" role="option" aria-selected={false} variant="medicalOutline" key={row.id} onClick={() => void pick(row)}>{row.last_name.toUpperCase()} {row.first_name} · {row.birth_date.split('-').reverse().join('/')}</Button>)}</div>}
          </>} />
        </div>
        <Label>Lieu<select className="input" value={location} onChange={event => { const value = event.target.value === 'domicile' ? 'domicile' : 'cabinet'; setLocation(value); if (!manualAmount) setAmount(defaultAccount(value, dayTime || undefined).amount_cents / 100); if (value === 'domicile' && !address) setAddress([patient.adresse, patient.cp, patient.commune].filter(Boolean).join(', ')); }}><option value="cabinet">Au cabinet</option><option value="domicile">À domicile</option></select></Label>
        {location === 'domicile' && <Label className="forgotten-care-wide">Adresse du rendez-vous<AddressSuggest className="input" ariaLabel="Adresse du rendez-vous" value={address} onChange={setAddress} presets={patient.adresse ? [{ street: patient.adresse, postalCode: patient.cp ?? '', city: patient.commune ?? '' }] : []} onPick={a => setAddress([a.street, `${a.postalCode} ${a.city}`.trim()].filter(Boolean).join(', '))} /></Label>}
        <Label>Montant encaissé (€)<Input required type="number" min="0" step="0.01" value={amount} onChange={event => { setManualAmount(true); setAmount(Number(event.target.value)); }} /></Label>
        <Label>Encaissement<select className="input" value={method} onChange={event => { const value=event.target.value; if(value==='cash'||value==='payconiq'||value==='transfer'||value==='invoice')setMethod(value); }}><option value="cash">Espèces</option><option value="payconiq">Bancontact / QR / en ligne</option><option value="transfer">Virement</option><option value="invoice">Facture</option></select></Label>
        {error && <p role="alert" className="forgotten-care-wide text-destructive">{error}</p>}
        <Button className="forgotten-care-wide h-auto whitespace-normal" type="submit" variant="medical" disabled={busy || !dayTime || !patient.nom.trim() || !patient.prenom.trim() || !patient.naissance}>{busy ? 'Ajout en cours…' : formattedDate ? `${selectedPatient ? 'Valider le RDV oublié' : 'Valider new patient et new rdv'} pour le ${formattedDate}` : 'Choisir la date et l’heure du RDV'}</Button>
      </form>
    </>}
    {message && <p role="status" className="accounting-success">{message}</p>}
  </section>;
}
