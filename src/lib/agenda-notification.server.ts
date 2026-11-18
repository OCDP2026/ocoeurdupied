import {agendaNotice,isLastMinute} from './agenda-policy';
const OWNERS=['sophielincz.ocdp@gmail.com','info.ocdp@gmail.com','agenda.ocdp@gmail.com'];
const PRACTITIONER_EMAILS:Record<string,string>={peggy:'peggy.teteauxpieds@gmail.com',lucie:'soinslucie@gmail.com'};
export function agendaAlertRecipients(practitioner?:string|null){
  const own=practitioner?PRACTITIONER_EMAILS[practitioner.trim().toLowerCase()]:undefined;
  return own?[...OWNERS,own]:[...OWNERS];
}
export async function notifyAgendaChange(action:'création'|'modification'|'annulation',operation:string,practitioner?:string|null,startsAt?:string|null) {
  const lastMinute=!!startsAt&&isLastMinute(startsAt);
  try {
    const {sendTemplateEmail}=await import('./email-templates/send-email');
    let sent=false;
    for(const to of agendaAlertRecipients(practitioner)){
      try{const r=await sendTemplateEmail('agenda-change',to,{templateData:{notice:agendaNotice(action,lastMinute),lastMinute},idempotencyKey:`agenda-change-${operation}-${to}`});sent=sent||r.sent;}catch{}
    }
    return {sent};
  } catch { return {sent:false as const}; }
}
