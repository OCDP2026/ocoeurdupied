import { useState } from 'react';
import { IdentityStep, HistoryStep, ConsultStep, ActsStep, DressingStep } from './anamnesis/steps';
import { PodologyEvaluation } from './anamnesis/podology-evaluation';
import { newPatient, newVisit, type Patient, type Visit } from '@/lib/anamnesis/model';
import { visitToday } from '@/lib/anamnesis/visit-details';
import { Button } from './ui/button';
import { TeamAppointmentEditor } from './team-appointment-editor';
import { supabase } from '@/integrations/supabase/client';

export function TeamPatientCreate({ practitioner, adminView, onSaved }: {
  practitioner?: 'Peggy' | 'Lucie' | 'Sophie' | undefined;
  adminView: boolean;
  onSaved: () => void;
}) {
  const [patient, setPatient] = useState(() => ({ ...newPatient(), visits: [{ ...newVisit(), date: visitToday() }] }));
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [booking, setBooking] = useState(false);
  const [recordId, setRecordId] = useState<string>('');
  const [error, setError] = useState('');
  const save = async () => {
    setError('');
    const row = { record: JSON.parse(JSON.stringify(patient)), last_name: patient.nom.trim(), first_name: patient.prenom.trim(), practitioner: practitioner ?? null };
    const res = recordId ? await supabase.from('team_patients').update(row).eq('id', recordId).select('id').single() : await supabase.from('team_patients').insert(row).select('id').single();
    if (res.error || !res.data) { setError('La fiche n’a pas pu être enregistrée. Réessayez.'); return; }
    setRecordId(res.data.id); setSaved(true);
  };
  const set = <K extends keyof Patient>(key: K, value: Patient[K]) => {
    setPatient(p => ({ ...p, [key]: value }));
    setSaved(false);
    setBooking(false);
  };
  const address = [patient.adresse, [patient.cp, patient.commune].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const visit = patient.visits[0];
  const setV = <K extends keyof Visit>(key: K, value: Visit[K]) => set('visits', patient.visits.map((v, i) => i === 0 ? { ...v, [key]: value } : v));
  return <section className="anamnesis-shell grid gap-4" aria-label="Créer un patient">
    <h3 className="text-xl font-semibold">Créer un patient</h3>
    <nav className="anamnesis-steps" aria-label="Création de la fiche patient">{['Identité', 'Dossier médical', 'Bilan podologique'].map((label, i) => <Button key={label} variant={step === i ? 'medical' : 'medicalOutline'} aria-pressed={step === i} onClick={() => setStep(i)}>{i + 1} · {label}</Button>)}</nav>
    {step === 0 && <IdentityStep p={patient} set={set} />}
    {step === 1 && <HistoryStep p={patient} set={set} />}
    {step === 2 && visit && <><ConsultStep v={visit} setV={setV} /><details className="anamnesis-fold" open><summary>Évaluation podologique</summary><PodologyEvaluation v={visit} onChange={feet => setV('pieds', feet)} /></details><ActsStep v={visit} setV={setV} /><DressingStep v={visit} setV={setV} /></>}
    <Button variant="medical" disabled={!patient.nom.trim() || !patient.prenom.trim() || !patient.naissance} onClick={save}>Enregistrer patient</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {saved && <p role="status" className="text-sm">Fiche patient enregistrée, même sans rendez-vous. Vous pouvez ensuite choisir la date et l’heure.</p>}
    {saved && <Button variant="medical" onClick={() => setBooking(true)}>Continuer vers date et heure</Button>}
    {booking && <TeamAppointmentEditor identity={patient} patient={{ firstName: patient.prenom, lastName: patient.nom, birthDate: patient.naissance, phone: patient.tel, email: patient.email, address }} initialPractitioner={practitioner} {...(!adminView && practitioner ? { onlyPractitioner: practitioner.toLowerCase() as 'peggy' | 'lucie' | 'sophie' } : {})} adminView={adminView} onSaved={onSaved} />}
  </section>;
}