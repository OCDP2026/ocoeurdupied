import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { getPatientBilans } from '@/lib/patient-bilans.functions';
import type { Patient } from '@/lib/anamnesis/model';
import { Button } from './ui/button';

export function PatientBilanDates({ patient, bookingId }: { patient: Patient; bookingId?: string }) {
  const load = useServerFn(getPatientBilans);
  const { data = [], error, isLoading } = useQuery({ queryKey: ['patient-bilan-dates', patient.nom, patient.prenom, patient.naissance], queryFn: () => load({ data: { nom: patient.nom, prenom: patient.prenom, naissance: patient.naissance } }), enabled: !!patient.nom && !!patient.prenom && !!patient.naissance });
  return <section className="grid gap-3" aria-label="Bilans de tous les rendez-vous"><h3 className="font-semibold">Bilans par rendez-vous</h3>{isLoading && <p role="status">Chargement des dates…</p>}{error && <p role="alert">Les dates ne peuvent pas être chargées.</p>}<div className="flex flex-wrap gap-2">{data.map(v => <Button key={`${v.bookingId}-${v.visitId}`} variant="medicalOutline" className="action-bilan" asChild><Link to="/anamnese/$bookingId" params={{ bookingId: v.bookingId }} hash={`bilan-${v.visitId}`} aria-current={v.bookingId === bookingId ? 'page' : undefined}>{new Date(`${v.date}T12:00:00`).toLocaleDateString('fr-BE')}</Link></Button>)}</div></section>;
}