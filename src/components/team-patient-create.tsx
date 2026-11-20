import { useState } from 'react';
import { IdentityStep } from './anamnesis/steps';
import { newPatient, type Patient } from '@/lib/anamnesis/model';
import { Button } from './ui/button';
import { TeamAppointmentEditor } from './team-appointment-editor';

export function TeamPatientCreate({ practitioner, adminView, onSaved }: {
  practitioner?: 'Peggy' | 'Lucie' | 'Sophie' | undefined;
  adminView: boolean;
  onSaved: () => void;
}) {
  const [patient, setPatient] = useState(newPatient);
  const [booking, setBooking] = useState(false);
  const set = <K extends keyof Patient>(key: K, value: Patient[K]) => {
    setPatient(p => ({ ...p, [key]: value }));
    setBooking(false);
  };
  const address = [patient.adresse, [patient.cp, patient.commune].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return <section className="anamnesis-shell grid gap-4" aria-label="Créer un patient">
    <h3 className="text-xl font-semibold">Créer un patient</h3>
    <IdentityStep p={patient} set={set} />
    <Button variant="medical" disabled={!patient.nom.trim() || !patient.prenom.trim() || !patient.naissance} onClick={() => setBooking(true)}>Choisir un rendez-vous pour enregistrer la fiche</Button>
    {booking && <TeamAppointmentEditor identity={patient} patient={{ firstName: patient.prenom, lastName: patient.nom, birthDate: patient.naissance, phone: patient.tel, email: patient.email, address }} initialPractitioner={practitioner} {...(!adminView && practitioner ? { onlyPractitioner: practitioner.toLowerCase() as 'peggy' | 'lucie' | 'sophie' } : {})} adminView={adminView} onSaved={onSaved} />}
  </section>;
}