export const initialAgendaView = 'mois' as const;
export function needsPatientAddress(location: 'cabinet' | 'domicile') { return location === 'domicile'; }
export function validChangeReason(reason:string) { return reason.trim().length>0 && reason.trim().length<=500; }
/** True when an appointment starts today or tomorrow (Brussels calendar days). */
export function isLastMinute(startsAt: string | Date, now: Date = new Date()) {
  const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Brussels' });
  const start = new Date(startsAt); if (Number.isNaN(start.getTime()) || start.getTime() < now.getTime()) return false;
  const tomorrow = new Date(now.getTime() + 24 * 3600_000);
  return day(start) === day(now) || day(start) === day(tomorrow);
}
export function agendaNotice(action: 'création' | 'modification' | 'annulation', lastMinute = false) {
  return `${lastMinute && action !== 'annulation' ? '⚠️ RENDEZ-VOUS DE DERNIÈRE MINUTE (aujourd’hui ou demain). ' : ''}Un changement (${action}) a été enregistré dans l’agenda. Consultez votre espace équipe pour connaître les détails et la raison.`;
}
export function formatBirthDateFr(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso.trim();
}
export function agendaChangeSubject(
  action: 'création' | 'modification' | 'annulation',
  patient?: { lastName: string; firstName: string; birthDate: string },
  lastMinute = false,
) {
  if (patient && (action === 'modification' || action === 'annulation')) {
    const tag = action === 'annulation' ? 'RDV Annulé' : 'RDV Reporté';
    return `${patient.lastName.trim().toUpperCase()} ${patient.firstName.trim()} - ${formatBirthDateFr(patient.birthDate)} - ${tag}`;
  }
  return lastMinute
    ? '⚠️ Rendez-vous de dernière minute — Ô Cœur du Pied'
    : 'Changement dans l’agenda — Ô Cœur du Pied';
}
export function practitionerViewRows<T extends {practitioner:string}>(rows:T[],name:string) {
  return name ? rows.filter(row=>row.practitioner.toLowerCase()===name.toLowerCase()) : rows;
}