import { PatientAddressAlert } from './patient-address-alert';
import { PractitionerField } from './practitioner-field';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { IdentityStep, HistoryStep, ConsultStep } from './anamnesis/steps';
import { PodologySections } from './anamnesis/podology-sections';
import { PatientExistsAlert, type ExistingPatient } from './patient-exists-alert';
import { migratePatient, newPatient, newVisit, type Patient, type Visit } from '@/lib/anamnesis/model';
import { formatUserErrorMessage } from '@/lib/user-error-message';
import { visitToday } from '@/lib/anamnesis/visit-details';
import { Button } from './ui/button';
import { TeamAppointmentEditor } from './team-appointment-editor';
import { saveTeamPatient, PatientExistsError, findExistingPatient } from '@/lib/team-patients';
import { patientAddressSaveError, canDeletePatient } from '@/lib/team-patient-validation';
import { TeamPurgePatientDossier } from './team-purge-booking';
import { storeClinicalPhotos, loadClinicalPhotos } from '@/lib/clinical-photos';
import { useServerFn } from '@tanstack/react-start';
import { exportStandaloneClinicalPdf } from '@/lib/team-patient-clinical.functions';
import { supabase } from '@/integrations/supabase/client';
import { PodologyPrint } from './anamnesis/podology-evaluation';
import { visitMarkers } from '@/lib/anamnesis/photo-analysis';
import { photoConsentError } from '@/lib/anamnesis/photo-policy';
import { PhotoGallery } from './anamnesis/photo-gallery';
import { missingPhotoDate } from '@/lib/anamnesis/photo-gallery';
import { PatientActionHistory } from './patient-action-history';

export function TeamPatientCreate({ practitioner, adminView, onSaved, initial, prefill, onClose }: {
  practitioner?: 'Peggy' | 'Lucie' | 'Sophie' | undefined;
  adminView: boolean;
  onSaved: () => void;
  initial?: { id: string; record: Patient } | undefined;
  prefill?: { record: Patient } | undefined;
  onClose?: (() => void) | undefined;
}) {
  const sourceRecord = initial?.record ?? prefill?.record;
  const [patient, setPatient] = useState<Patient>(() => {
    if (!sourceRecord) return { ...newPatient(), visits: [{ ...newVisit(), date: visitToday() }] };
    const migrated = migratePatient({ ...newPatient(), ...sourceRecord });
    return migrated.visits.length ? migrated : { ...migrated, visits: [{ ...newVisit(), date: visitToday() }] };
  });
  const [step, setStep] = useState(0);
  const [assigned, setAssigned] = useState(practitioner);
  const [visitIndex, setVisitIndex] = useState(0);
  const [saved, setSaved] = useState(!!initial);
  const [booking, setBooking] = useState(false);
  const [recordId, setRecordId] = useState<string>(initial?.id ?? '');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [reassignedNotice, setReassignedNotice] = useState('');
  const [addressAlert, setAddressAlert] = useState('');
  const [matches, setMatches] = useState<ExistingPatient[]>([]);
  const exportPdf=useServerFn(exportStandaloneClinicalPdf);
  const [history,setHistory]=useState<{record:Patient;recorded_at:string}[]>([]);
  const [fullHistoryOpen,setFullHistoryOpen]=useState(false);
  const save = async () => {
    setError(''); setReassignedNotice(''); setBusy(true);
    try {
      if (!recordId) { const existing = await findExistingPatient(patient); if (existing.length) throw new PatientExistsError(existing); }
      const addressError = patientAddressSaveError(patient);
      if (addressError) { setError(addressError); setAddressAlert(addressError); setStep(0); return; }
      const consentError = photoConsentError(patient.visits);
      if (consentError) { setError(consentError); setStep(2); return; }
      if (missingPhotoDate(patient.visits)) { setError('Veuillez renseigner la date de prise de chaque nouvelle photo.'); setStep(2); return; }
      // Create identity first so private photo uploads have an authorized patient folder.
      const withoutPhotos = JSON.parse(JSON.stringify(patient, (key,value) => ['photosAvant','photosApres','photosPansement','photos'].includes(key) ? [] : value)) as Patient;
      const id = recordId || await saveTeamPatient(withoutPhotos, assigned); setRecordId(id);
      const stored = await storeClinicalPhotos(patient,id);
      const reassignedAway = Boolean(!adminView && initial && assigned && practitioner && assigned.toLowerCase() !== practitioner.toLowerCase());
      await saveTeamPatient(stored, assigned, id);
      if (reassignedAway) {
        setReassignedNotice(`Fiche patient enregistrée et attribuée à ${assigned}.`);
      } else {
        setPatient(await loadClinicalPhotos(stored));
      }
      setSaved(true); onSaved(); void qc.invalidateQueries({ queryKey: ['team-patients'] }); }
    catch (e) { if (e instanceof PatientExistsError) setMatches(e.matches); else { setError(e instanceof Error ? e.message : 'La fiche n’a pas pu être enregistrée. Réessayez.'); if (/griffe/.test(e instanceof Error ? e.message : '')) setStep(2); } }
    finally { setBusy(false); }
  };
  const set = <K extends keyof Patient>(key: K, value: Patient[K]) => {
    setPatient(p => ({ ...p, [key]: value }));
    setSaved(false);
    setBooking(false);
  };
  const address = [patient.adresse, [patient.cp, patient.commune].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const visit = patient.visits[visitIndex];
  const setV = <K extends keyof Visit>(key: K, value: Visit[K]) => {setPatient(p=>({...p,visits:p.visits.map((v,i)=>i===visitIndex?{...v,[key]:value}:v)}));setSaved(false);setBooking(false);};
  return <section className="anamnesis-shell grid gap-4" aria-label="Créer un patient">
    <PatientExistsAlert matches={matches} onClose={() => setMatches([])} onResume={(id, p) => { setPatient(p); setRecordId(id); setSaved(true); setStep(0); setError(''); }} />
    <PatientAddressAlert message={addressAlert} onClose={() => { setAddressAlert(''); setStep(0); }} /><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xl font-semibold">{initial ? `Fiche de ${patient.prenom} ${patient.nom}` : 'Créer un patient'}</h3>{onClose && <Button variant="medicalOutline" onClick={onClose}>Fermer</Button>}</div>
    <nav className="anamnesis-steps" aria-label="Création de la fiche patient">{['Identité', 'Dossier médical', 'Bilan podologique'].map((label, i) => <Button key={label} variant={step === i ? 'medical' : 'medicalOutline'} aria-pressed={step === i} aria-current={step === i ? 'step' : undefined} className={`anamnesis-step-${i === 0 ? 1 : i === 1 ? 3 : 4}`} onClick={() => setStep(i)}>{i + 1} · {label}</Button>)}</nav>
    {step === 0 && <IdentityStep p={patient} set={set} afterReference={<PractitionerField label="Praticienne affectée à la fiche patient" value={assigned ?? ''} editable={adminView || Boolean(initial)} onChange={name=>{setAssigned(name);setSaved(false);setBooking(false);}}/>} />}
    {step === 1 && <HistoryStep p={patient} set={set} />}
    {step === 2 && visit && <><div className="flex flex-wrap gap-2" aria-label="Dates des prises en charge">{patient.visits.map((v,i)=><Button key={v.id} variant={i===visitIndex?'medical':'medicalOutline'} onClick={()=>setVisitIndex(i)}>{new Date(`${v.date}T12:00:00`).toLocaleDateString('fr-BE')}</Button>)}</div><PractitionerField label={`Praticienne ayant pris en charge le patient le ${new Date(`${visit.date}T12:00:00`).toLocaleDateString('fr-BE')}`} value={visit.praticienne} editable onChange={name=>setV('praticienne',name)}/><ConsultStep v={visit} setV={setV} /><PodologySections v={visit} setV={setV} defaultPractitioner={assigned} /></>}
    {(!patient.nom.trim() || !patient.prenom.trim() || !patient.naissance) && <p className="text-sm">Nom, prénom et date de naissance sont nécessaires pour enregistrer.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {saved && <p role="status" className="text-sm">{reassignedNotice || 'Fiche patient enregistrée dans Patients, même sans rendez-vous.'}</p>}
    <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-stretch">
      <Button variant="medical" className="action-save-patient h-auto min-h-11 flex-1 whitespace-normal" disabled={busy || !patient.nom.trim() || !patient.prenom.trim() || !patient.naissance} onClick={() => void save()}>{busy ? 'Enregistrement…' : saved ? 'Patient enregistré ✓' : 'Enregistrer patient'}</Button>
      {saved && <Button variant="medical" className="h-auto min-h-11 flex-1 whitespace-normal" onClick={() => setBooking(true)}>Continuer vers date et heure</Button>}
      {onClose && <Button variant="medicalOutline" className="h-auto min-h-11 sm:min-w-28" onClick={onClose}>Fermer</Button>}
    </div>
    {recordId && canDeletePatient(adminView) && <TeamPurgePatientDossier patientId={recordId} patientName={`${patient.prenom} ${patient.nom}`} adminView={adminView} onDone={() => { void qc.invalidateQueries({ queryKey: ['team-patients'] }); void qc.invalidateQueries({ queryKey: ['all-booked-patients'] }); onSaved(); onClose?.(); }} />}
    {recordId&&<div className="grid gap-3"><div className="flex flex-wrap gap-2"><Button variant="medicalOutline" disabled={busy||!saved} onClick={async()=>{setBusy(true);try{const r=await exportPdf({data:{patientId:recordId}});window.open(r.url,'_blank','noopener,noreferrer');}catch(e){setError(formatUserErrorMessage(e,'Export impossible.'));}finally{setBusy(false);}}}>Télécharger l’anamnèse PDF</Button><Button variant="medicalOutline" onClick={async()=>{setError('');const r=await supabase.from('team_patient_revisions').select('record,recorded_at').eq('patient_id',recordId).order('recorded_at',{ascending:false});if(r.error)setError('Historique inaccessible.');else setHistory(await Promise.all((r.data??[]).map(async h=>{const base=migratePatient(h.record as unknown as Patient);return {record:await loadClinicalPhotos(base).catch(()=>base),recorded_at:h.recorded_at};})));}}>Historique des bilans</Button></div>{history.map((h,i)=><details className="anamnesis-fold" key={`${h.recorded_at}-${i}`}><summary>{new Date(h.recorded_at).toLocaleString('fr-BE')}</summary><div className="grid gap-4">{h.record.visits.map(v=><div key={v.id} className="grid gap-3"><p className="font-semibold">Bilan du {v.date}</p><PodologyPrint v={v}/><p>{v.compteRendu}</p><PhotoGallery visits={[v]}/>{visitMarkers(v).map((m,n)=><p key={m.id}>{n+1}. {m.side} · {m.view} : {m.label}</p>)}</div>)}</div></details>)}</div>}
    {recordId && <details className="anamnesis-fold" onToggle={event=>setFullHistoryOpen(event.currentTarget.open)}><summary>Historique complet</summary>{fullHistoryOpen && <PatientActionHistory patientId={recordId} />}</details>}
    {booking && <TeamAppointmentEditor identity={patient} patient={{ firstName: patient.prenom, lastName: patient.nom, birthDate: patient.naissance, phone: patient.tel, email: patient.email, address, street: patient.adresse, postalCode: patient.cp ?? '', city: patient.commune ?? '', accessNotes: patient.adresseInfo ?? '', location:visit?.lieu==='Domicile'?'domicile':'cabinet' }} initialPractitioner={assigned} {...(!adminView && assigned ? { onlyPractitioner: assigned.toLowerCase() as 'peggy' | 'lucie' | 'sophie' } : {})} adminView={adminView} onSaved={onSaved} />}
  </section>;
}