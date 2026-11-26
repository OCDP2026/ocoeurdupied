import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { MapPin, Search, CalendarPlus, Mail, Phone, UserRound } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { appointmentDraft, appointmentFields } from '@/lib/team-appointment-fields';
import { navigationLinks } from '@/lib/navigation-links';
import { Button } from './ui/button';
import { TeamAppointmentEditor } from './team-appointment-editor';
import { BookingHistory } from './team-bookings';
import { PatientCheckout } from './patient-checkout';
import { TeamReview } from './team-review';

export function TeamPatientPanel({ bookingId, adminView, onClose, onSaved }: {
  bookingId: string; adminView: boolean; onClose: () => void; onSaved: () => void;
}) {
  const [patient, setPatient] = useState<ReturnType<typeof appointmentDraft> | null>(null);
  const [tab, setTab] = useState('infos');
  const [edit, setEdit] = useState(false);
  const [future, setFuture] = useState(false);
  const [error, setError] = useState('');
  const [reload,setReload]=useState(0);
  const refresh=()=>{setReload(n=>n+1);onSaved();};
  useEffect(() => {
    let active = true;
    void supabase.from('bookings').select(appointmentFields).eq('id', bookingId).single().then(({ data, error }) => {
      if (!active) return;
      if (error || !data) setError('Fiche patient inaccessible.');
      else setPatient(appointmentDraft(data));
    });
    return () => { active = false; };
  }, [bookingId,reload]);
  if (!patient) return <p role={error ? 'alert' : 'status'}>{error || 'Chargement du patient…'}</p>;
  const nextPatient = { ...patient, location: patient.location };
  return <section className="team-patient-focus grid gap-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="text-xl font-semibold"><UserRound className="inline size-5 mr-2" />{patient.lastName.toUpperCase()} {patient.firstName}</h3><p className="text-sm text-muted-foreground">{new Date(`${patient.birthDate}T12:00:00`).toLocaleDateString('fr-BE')} · {patient.practitioner}</p></div>
      <Button variant="ghost" onClick={onClose}>Fermer</Button>
    </header>
    <nav className="team-patient-tabs" aria-label="Rubriques du patient">
      {[{ id: 'infos', label: 'Infos générales' }, { id: 'rdv', label: 'RDV' }, { id: 'facturation', label: 'Facturation' }, { id: 'anamnese', label: 'Anamnèse' }, { id: 'avis', label: 'Avis' }].map(t => <Button key={t.id} variant={tab === t.id ? 'medical' : 'medicalOutline'} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</Button>)}
    </nav>
    {tab === 'infos' && <>
      <dl className="team-patient-details"><div><dt>Adresse</dt><dd>{patient.address || 'Non renseignée'}</dd></div><div><dt>Téléphone</dt><dd><a href={`tel:${patient.phone}`}><Phone className="inline size-4 mr-2" />{patient.phone}</a></dd></div><div><dt>E-mail</dt><dd><a href={`mailto:${patient.email}`}><Mail className="inline size-4 mr-2" />{patient.email || 'Non renseigné'}</a></dd></div>{patient.accessNotes && <div><dt>Précisions d’accès</dt><dd>{patient.accessNotes}</dd></div>}<div><dt>Référence</dt><dd>{patient.referral || 'Non renseignée'}{patient.referralOther ? ` · ${patient.referralOther}` : ''}</dd></div></dl>
      {patient.address && <div className="flex flex-wrap gap-2"><Button variant="medical" asChild><a href={navigationLinks(patient.address).googleMaps} target="_blank" rel="noopener noreferrer"><MapPin />Google Maps</a></Button><Button variant="medical" asChild><a href={navigationLinks(patient.address).waze} target="_blank" rel="noopener noreferrer"><MapPin />Waze</a></Button></div>}
      <Button variant="medicalOutline" onClick={() => setEdit(v => !v)}>Modifier les informations</Button>
      {edit && <TeamAppointmentEditor bookingId={bookingId} adminView={adminView} onSaved={refresh} />}
    </>}
    {tab === 'rdv' && <><div className="flex flex-wrap gap-2"><Button variant="medicalOutline" onClick={() => setFuture(false)}>Déplacer · annuler · confirmer</Button><Button variant="medical" onClick={() => setFuture(true)}><CalendarPlus />Programmer un nouveau RDV</Button></div>{future ? <TeamAppointmentEditor patient={nextPatient} initialPractitioner={patient.practitioner} {...(!adminView ? {onlyPractitioner: patient.practitioner.toLowerCase() as 'peggy' | 'lucie' | 'sophie'} : {})} adminView={adminView} onSaved={refresh} /> : <TeamAppointmentEditor bookingId={bookingId} adminView={adminView} onSaved={refresh} />}<BookingHistory bookingId={bookingId} /></>}
    {tab === 'facturation' && <PatientCheckout bookingId={bookingId} practitioner={patient.practitioner} location={patient.location} />}
    {tab === 'anamnese' && <Button asChild variant="medical"><Link to="/anamnese/$bookingId" params={{ bookingId }}><Search />Ouvrir l’anamnèse · historique et soins</Link></Button>}
    {tab === 'avis' && <TeamReview onClose={() => setTab('infos')} />}
  </section>;
}