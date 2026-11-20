import { PatientAddressAlert } from './patient-address-alert';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { IdentityStep, HistoryStep, ConsultStep } from './anamnesis/steps';
import { PodologySections } from './anamnesis/podology-sections';
import { PatientExistsAlert, type ExistingPatient } from './patient-exists-alert';
import { newPatient, newVisit, type Patient, type Visit } from '@/lib/anamnesis/model';
import { visitToday } from '@/lib/anamnesis/visit-details';
import { Button } from './ui/button';
import { TeamAppointmentEditor } from './team-appointment-editor';
import { saveTeamPatient, deleteTeamPatient, PatientExistsError, findExistingPatient } from '@/lib/team-patients';
import { patientAddressError, canDeletePatient } from '@/lib/team-patient-validation';

export function TeamPatientCreate({ practitioner, adminView, onSaved, initial, onClose }: {
  practitioner?: 'Peggy' | 'Lucie' | 'Sophie' | undefined;
  adminView: boolean;
  onSaved: () => void;
  initial?: { id: string; record: Patient } | undefined;
  onClose?: (() => void) | undefined;
}) {
  const [patient, setPatient] = useState<Patient>(() => initial ? { ...newPatient(), ...initial.record, visits: initial.record.visits?.length ? initial.record.visits.map(v => ({ ...newVisit(), ...v })) : [{ ...newVisit(), date: visitToday() }] } : { ...newPatient(), visits: [{ ...newVisit(), date: visitToday() }] });
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [booking, setBooking] = useState(false);
  const [recordId, setRecordId] = useState<string>(initial?.id ?? '');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [addressAlert, setAddressAlert] = useState('');
  const [matches, setMatches] = useState<ExistingPatient[]>([]);
  const save = async () => {
    setError(''); setBusy(true);
    try {
      if (!recordId) { const existing = await findExistingPatient(patient); if (existing.length) throw new PatientExistsError(existing); }
      const addressError = patientAddressError(patient);
      if (addressError) { setError(addressError); setAddressAlert(addressError); setStep(0); return; }
      const id = await saveTeamPatient(patient, practitioner, recordId || undefined); setRecordId(id); setSaved(true); onSaved(); void qc.invalidateQueries({ queryKey: ['team-patients'] }); }
    catch (e) { if (e instanceof PatientExistsError) setMatches(e.matches); else { setError(e instanceof Error ? e.message : 'La fiche n’a pas pu être enregistrée. Réessayez.'); if (/griffe/.test(e instanceof Error ? e.message : '')) setStep(2); } }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!canDeletePatient(adminView) || !recordId || !window.confirm(`Supprimer définitivement la fiche de ${patient.prenom} ${patient.nom} ?`)) return;
    try { await deleteTeamPatient(recordId); onSaved(); onClose?.(); } catch { setError('La fiche n’a pas pu être supprimée.'); }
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
    <PatientExistsAlert matches={matches} onClose={() => setMatches([])} onResume={(id, p) => { setPatient(p); setRecordId(id); setSaved(true); setStep(0); setError(''); }} />
    <PatientAddressAlert message={addressAlert} onClose={() => { setAddressAlert(''); setStep(0); }} /><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xl font-semibold">{initial ? `Fiche de ${patient.prenom} ${patient.nom}` : 'Créer un patient'}</h3>{onClose && <Button variant="medicalOutline" onClick={onClose}>Fermer</Button>}</div>
    <nav className="anamnesis-steps" aria-label="Création de la fiche patient">{['Identité', 'Dossier médical', 'Bilan podologique'].map((label, i) => <Button key={label} variant={step === i ? 'medical' : 'medicalOutline'} aria-pressed={step === i} onClick={() => setStep(i)}>{i + 1} · {label}</Button>)}</nav>
    {step === 0 && <IdentityStep p={patient} set={set} />}
    {step === 1 && <HistoryStep p={patient} set={set} />}
    {step === 2 && visit && <><ConsultStep v={visit} setV={setV} /><PodologySections v={visit} setV={setV} /></>}
    <Button variant="medical" disabled={busy || !patient.nom.trim() || !patient.prenom.trim() || !patient.naissance} onClick={() => void save()}>{busy ? 'Enregistrement…' : saved ? 'Patient enregistré ✓' : 'Enregistrer patient'}</Button>
    {(!patient.nom.trim() || !patient.prenom.trim() || !patient.naissance) && <p className="text-sm">Nom, prénom et date de naissance sont nécessaires pour enregistrer.</p>}
    {recordId && canDeletePatient(adminView) && <Button variant="medicalOutline" onClick={() => void remove()}>Supprimer ce patient</Button>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {saved && <p role="status" className="text-sm">Fiche patient enregistrée dans Patients, même sans rendez-vous.</p>}
    {saved && <Button variant="medical" onClick={() => setBooking(true)}>Continuer vers date et heure</Button>}
    {booking && <TeamAppointmentEditor identity={patient} patient={{ firstName: patient.prenom, lastName: patient.nom, birthDate: patient.naissance, phone: patient.tel, email: patient.email, address }} initialPractitioner={practitioner} {...(!adminView && practitioner ? { onlyPractitioner: practitioner.toLowerCase() as 'peggy' | 'lucie' | 'sophie' } : {})} adminView={adminView} onSaved={onSaved} />}
  </section>;
}