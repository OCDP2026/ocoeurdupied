import {agendaChangeSubject,agendaNotice,isLastMinute} from './agenda-policy';
const OWNERS=['sophielincz.ocdp@gmail.com','info.ocdp@gmail.com','agenda.ocdp@gmail.com'];
const PRACTITIONER_EMAILS:Record<string,string>={peggy:'peggy.teteauxpieds@gmail.com',lucie:'soinslucie@gmail.com'};
export function agendaAlertRecipients(practitioner?:string|null){
  const own=practitioner?PRACTITIONER_EMAILS[practitioner.trim().toLowerCase()]:undefined;
  return own?[...OWNERS,own]:[...OWNERS];
}
export type AgendaChangeMeta = {
  patient?: { lastName: string; firstName: string; birthDate: string };
  details?: string;
  driveFolderUrl?: string | null;
  customSubject?: string;
};
export async function notifyAgendaChange(action:'création'|'modification'|'annulation',operation:string,practitioner?:string|null,startsAt?:string|null,meta?:AgendaChangeMeta) {
  const lastMinute=!!startsAt&&isLastMinute(startsAt);
  const subject=meta?.customSubject?.trim()||agendaChangeSubject(action,meta?.patient,lastMinute);
  try {
    const {sendTemplateEmail}=await import('./email-templates/send-email');
    let sent=false;
    for(const to of agendaAlertRecipients(practitioner)){
      const isCentral=to==='agenda.ocdp@gmail.com';
      const usePatientSubject=Boolean(meta?.customSubject?.trim())||((action==='modification'||action==='annulation')&&Boolean(meta?.patient));
      try{const r=await sendTemplateEmail('agenda-change',to,{templateData:{notice:agendaNotice(action,lastMinute),lastMinute,...(usePatientSubject?{subject}:{}),...(isCentral&&meta?.details?{details:meta.details}:{}),...(isCentral&&meta?.driveFolderUrl?{driveFolderUrl:meta.driveFolderUrl}:{})},idempotencyKey:`agenda-change-${operation}-${to}`});sent=sent||r.sent;}catch{}
    }
    return {sent};
  } catch { return {sent:false as const}; }
}
