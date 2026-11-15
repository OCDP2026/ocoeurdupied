import { sectorBySlug, sectorFromAddress } from './home-sectors';
export type CalendarPatient = { firstName: string; lastName: string; birthDate: string; phone: string; email: string; address: string; sector?: string | null | undefined };
export function calendarPatientFields(patient: CalendarPatient) {
  const sector = patient.sector ? sectorBySlug(patient.sector)?.name ?? patient.sector : sectorFromAddress(patient.address)?.name ?? 'Cabinet de Meise';
  const details = [`Nom : ${patient.lastName}`, `Prénom : ${patient.firstName}`, `Date de naissance : ${patient.birthDate}`, `Téléphone / GSM : ${patient.phone}`, `E-mail : ${patient.email}`, `Adresse : ${patient.address || 'Non renseignée'}`, `Secteur : ${sector}`];
  return { location: details.join(' · '), description: details.join('\n') };
}