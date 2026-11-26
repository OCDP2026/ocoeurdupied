import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { CALENDAR_ASSIGNMENT_AUDIT,calendarAssignmentSchema,readCalendarAssignment } from './calendar-assignment';
import { practitioners } from './booking-rules';

export const reassignExternalAppointment=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>calendarAssignmentSchema.parse(d)).handler(async({data,context})=>{
  const [{data:member},{data:admin,error}]=await Promise.all([context.supabase.rpc('is_team_member',{_user_id:context.userId}),context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'})]);
  if(!member||error||!admin)throw new Error('La réattribution est réservée à Admin.');
  const {getCalendarEvent,reassignCalendarEvent,repairReassignedCalendarEvent}=await import('./google-calendar.server');
  const prior=await context.supabase.from('dossier_audit').select('action').like('action',CALENDAR_ASSIGNMENT_AUDIT+'%').order('created_at',{ascending:false});
  if(prior.error)throw new Error('L’historique des attributions ne peut pas être vérifié.');
  const last=(prior.data??[]).map(r=>readCalendarAssignment(r.action)).find(e=>e?.eventId===data.eventId&&e.state==='completed');
  if(last&&last.source===data.source&&last.target===data.target&&Date.parse(last.start)===Date.parse(data.expectedStart)&&Date.parse(last.end)===Date.parse(data.expectedEnd))return repairReassignedCalendarEvent(data.target,data.eventId,practitioners.find(p=>p.id===data.target)?.bookingColorId??'7',data.expectedStart,data.expectedEnd);
  const current=await getCalendarEvent(data.source,data.eventId);
  const entry={eventId:data.eventId,source:data.source,target:data.target,start:data.expectedStart,end:data.expectedEnd,title:(current.summary??'Rendez-vous').split(/\s*\/\s*(?:Phone|Email):/i)[0]??'Rendez-vous',reason:data.reason};
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const actor=await context.supabase.from('team_members').select('display_name').eq('user_id',context.userId).eq('active',true).single();
  const audit=async(state:'requested'|'completed'|'failed')=>{const r=await supabaseAdmin.from('dossier_audit').insert({actor_id:context.userId,actor_name:actor.data?.display_name??'Administration',action:CALENDAR_ASSIGNMENT_AUDIT+JSON.stringify({...entry,state})});if(r.error)throw new Error('L’historique ne peut pas être enregistré.');};
  await audit('requested');
  let result;
  try {result=await reassignCalendarEvent(data.source,data.target,data.eventId,data.expectedStart,data.expectedEnd,practitioners.find(p=>p.id===data.target)?.bookingColorId??'7');}catch(e){await audit('failed');throw e;}
  await audit('completed');
  const {notifyAgendaChange}=await import('./agenda-notification.server');
  await notifyAgendaChange('modification',crypto.randomUUID(),data.target,data.expectedStart);
  return result;
});

export const getExternalAssignmentHistory=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({eventId:z.string().max(1024).optional(),from:z.string().date().optional(),until:z.string().date().optional()}).parse(d)).handler(async({data,context})=>{
  const [{data:member},{data:admin}]=await Promise.all([context.supabase.rpc('is_team_member',{_user_id:context.userId}),context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'})]);
  if(!member||!admin)return [];
  const rows=await context.supabase.from('dossier_audit').select('id,action,actor_name,created_at').like('action',CALENDAR_ASSIGNMENT_AUDIT+'%').order('created_at',{ascending:false});
  if(rows.error)throw new Error('Historique des réattributions inaccessible.');
  return (rows.data??[]).flatMap(row=>{const entry=readCalendarAssignment(row.action);if(!entry||entry.state!=='completed'||(data.eventId&&entry.eventId!==data.eventId))return [];const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date(entry.start));if((data.from&&date<data.from)||(data.until&&date>data.until))return [];return [{...entry,id:row.id,actor:row.actor_name,at:row.created_at}];});
});