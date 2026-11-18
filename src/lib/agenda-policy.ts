export const initialAgendaView = 'semaine' as const;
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
export function practitionerViewRows<T extends {practitioner:string}>(rows:T[],name:string) {
  return name ? rows.filter(row=>row.practitioner.toLowerCase()===name.toLowerCase()) : rows;
}