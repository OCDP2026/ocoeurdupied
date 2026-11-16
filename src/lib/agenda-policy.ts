export const initialAgendaView = 'semaine' as const;
export function needsPatientAddress(location: 'cabinet' | 'domicile') { return location === 'domicile'; }
export function validChangeReason(reason:string) { return reason.trim().length>0 && reason.trim().length<=500; }
export function agendaNotice(action: 'création' | 'modification' | 'annulation') {
  return `Un changement (${action}) a été enregistré dans l’agenda. Consultez votre espace équipe pour connaître les détails et la raison.`;
}
export function practitionerViewRows<T extends {practitioner:string}>(rows:T[],name:string) {
  return name ? rows.filter(row=>row.practitioner.toLowerCase()===name.toLowerCase()) : rows;
}