import { sectorBySlug, sectorFromAddress } from './home-sectors';
export type CalendarPatient = { firstName: string; lastName: string; birthDate: string; phone: string; email: string; address: string; sector?: string | null | undefined; dossierUrl?:string|null|undefined; bookingId?:string|undefined };
export function calendarPatientFields(patient: CalendarPatient) {
  const sector = patient.sector ? sectorBySlug(patient.sector)?.name ?? patient.sector : sectorFromAddress(patient.address)?.name ?? 'Cabinet de Meise';
  const details = [`Nom : ${patient.lastName}`, `Prénom : ${patient.firstName}`, `Date de naissance : ${patient.birthDate}`, `Téléphone / GSM : ${patient.phone}`, `E-mail : ${patient.email}`, `Adresse : ${patient.address || 'Non renseignée'}`, `Secteur : ${sector}`];
  const links=[patient.dossierUrl?`Dossier patient (Drive privé) : ${patient.dossierUrl}`:'',patient.bookingId?`Anamnèse (connexion équipe requise) : https://ocoeurdupied.be/anamnese/${patient.bookingId}`:''].filter(Boolean);
  return { location: details.join(' · '), description: [...details,...links].join('\n') };
}