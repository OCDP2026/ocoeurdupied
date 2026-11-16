import {agendaNotice} from './agenda-policy';
export async function notifyAgendaChange(action:'création'|'modification'|'annulation',operation:string) {
  try {
    const {sendTemplateEmail}=await import('./email-templates/send-email');
    return await sendTemplateEmail('agenda-change','sophielincz76@gmail.com',{templateData:{notice:agendaNotice(action)},idempotencyKey:`agenda-change-${operation}`});
  } catch { return {sent:false as const}; }
}