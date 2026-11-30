import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { CALENDAR_ASSIGNMENT_AUDIT,calendarAssignmentSchema,externalAppointmentEditSchema,readCalendarAssignment } from './calendar-assignment';
import { practitioners } from './booking-rules';
import { canReassignPractitioner } from './practitioner-assignment';

export const reassignExternalAppointment=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>calendarAssignmentSchema.parse(d)).handler(async({data,context})=>{
  const [{data:member},{data:admin,error},actor]=await Promise.all([context.supabase.rpc('is_team_member',{_user_id:context.userId}),context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),context.supabase.from('team_members').select('display_name').eq('user_id',context.userId).eq('active',true).maybeSingle()]);
  if(!member||error||!canReassignPractitioner(Boolean(admin),actor.data?.display_name,data.source))throw new Error('Vous pouvez réattribuer uniquement vos propres rendez-vous.');
  const {getCalendarEvent,reassignCalendarEvent,repairReassignedCalendarEvent}=await import('./google-calendar.server');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const prior=await supabaseAdmin.from('dossier_audit').select('action').like('action',CALENDAR_ASSIGNMENT_AUDIT+'%').order('created_at',{ascending:false});
  if(prior.error)throw new Error('L’historique des attributions ne peut pas être vérifié.');
  const last=(prior.data??[]).map(r=>readCalendarAssignment(r.action)).find(e=>e?.eventId===data.eventId&&e.state==='completed');
  if(last&&last.source===data.source&&last.target===data.target&&Date.parse(last.start)===Date.parse(data.expectedStart)&&Date.parse(last.end)===Date.parse(data.expectedEnd))return repairReassignedCalendarEvent(data.target,data.eventId,practitioners.find(p=>p.id===data.target)?.bookingColorId??'7',data.expectedStart,data.expectedEnd);
  const current=await getCalendarEvent(data.source,data.eventId);
  const entry={eventId:data.eventId,source:data.source,target:data.target,start:data.expectedStart,end:data.expectedEnd,title:(current.summary??'Rendez-vous').split(/\s*\/\s*(?:Phone|Email):/i)[0]??'Rendez-vous',reason:data.reason};
  const audit=async(state:'requested'|'completed'|'failed')=>{const r=await supabaseAdmin.from('dossier_audit').insert({actor_id:context.userId,actor_name:actor.data?.display_name??'Administration',action:CALENDAR_ASSIGNMENT_AUDIT+JSON.stringify({...entry,state})});if(r.error)throw new Error('L’historique ne peut pas être enregistré.');};
  await audit('requested');
  let result;
  try {result=await reassignCalendarEvent(data.source,data.target,data.eventId,data.expectedStart,data.expectedEnd,practitioners.find(p=>p.id===data.target)?.bookingColorId??'7');}catch(e){await audit('failed');throw e;}
  await audit('completed');
  const {notifyAgendaChange}=await import('./agenda-notification.server');
  await notifyAgendaChange('modification',crypto.randomUUID(),data.target,data.expectedStart);
  return result;
});

export const updateExternalAppointment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => externalAppointmentEditSchema.parse(d))
  .handler(async ({ data, context }) => {
    const [{ data: member }, { data: admin, error }, actor] = await Promise.all([
      context.supabase.rpc('is_team_member', { _user_id: context.userId }),
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
      context.supabase.from('team_members').select('display_name').eq('user_id', context.userId).eq('active', true).maybeSingle(),
    ]);
    if (!member || error || !canReassignPractitioner(Boolean(admin), actor.data?.display_name, data.source)) {
      throw new Error('Vous pouvez modifier uniquement vos propres rendez-vous.');
    }
    const { getCalendarEvent, updateCalendarAppointment } = await import('./google-calendar.server');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const current = await getCalendarEvent(data.source, data.eventId);
    const cleanTitle = (current.summary ?? 'Rendez-vous').split(/\s*\/\s*(?:Phone|Email):/i)[0] ?? 'Rendez-vous';
    const actorName = actor.data?.display_name ?? 'Administration';
    const movedPractitioner = data.source !== data.target;
    const nextLocation = data.locationChanged
      ? (data.locationMode === 'cabinet' ? 'Cabinet, Eeuwfeestlaan 6, 1860 Meise' : data.address.trim())
      : undefined;

    const assignmentEntry = {
      eventId: data.eventId,
      source: data.source,
      target: data.target,
      start: data.start,
      end: data.end,
      title: cleanTitle,
      reason: data.reason,
    };
    const logAssignment = async (state: 'requested' | 'completed' | 'failed') => {
      const r = await supabaseAdmin.from('dossier_audit').insert({
        actor_id: context.userId,
        actor_name: actorName,
        action: CALENDAR_ASSIGNMENT_AUDIT + JSON.stringify({ ...assignmentEntry, state }),
      });
      if (r.error) throw new Error('L’historique ne peut pas être enregistré.');
    };

    if (movedPractitioner) await logAssignment('requested');
    let result;
    try {
      result = await updateCalendarAppointment(data.source, data.target, data.eventId, {
        expectedStart: data.expectedStart,
        expectedEnd: data.expectedEnd,
        start: data.start,
        end: data.end,
        location: nextLocation,
        colorId: practitioners.find((p) => p.id === data.target)?.bookingColorId ?? '7',
      });
    } catch (e) {
      if (movedPractitioner) await logAssignment('failed');
      throw e;
    }
    if (movedPractitioner) await logAssignment('completed');

    const timeChanged = Date.parse(data.start) !== Date.parse(data.expectedStart) || Date.parse(data.end) !== Date.parse(data.expectedEnd);
    if (timeChanged || data.locationChanged) {
      const details = [
        timeChanged ? `horaire ${data.expectedStart} → ${data.start}` : '',
        data.locationChanged ? `lieu ${nextLocation}` : '',
      ].filter(Boolean).join(' · ');
      const r = await supabaseAdmin.from('dossier_audit').insert({
        actor_id: context.userId,
        actor_name: actorName,
        action: `modification agenda externe · ${cleanTitle} · ${data.target} · ${details} · motif : ${data.reason}`,
      });
      if (r.error) throw new Error('Rendez-vous modifié, mais la trace d’audit n’a pas pu être enregistrée.');
    }

    const { notifyAgendaChange } = await import('./agenda-notification.server');
    await notifyAgendaChange('modification', crypto.randomUUID(), data.target, data.start);
    return result;
  });

export const getExternalAssignmentHistory=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({eventId:z.string().max(1024).optional(),from:z.string().date().optional(),until:z.string().date().optional()}).parse(d)).handler(async({data,context})=>{
  const [{data:member},{data:admin},actor]=await Promise.all([context.supabase.rpc('is_team_member',{_user_id:context.userId}),context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),context.supabase.from('team_members').select('display_name').eq('user_id',context.userId).eq('active',true).maybeSingle()]);
  if(!member)return [];
  const own=actor.data?.display_name?.trim().toLowerCase()??'';
  if(!admin&&!own)return [];
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const rows=await supabaseAdmin.from('dossier_audit').select('id,action,actor_name,created_at').like('action',CALENDAR_ASSIGNMENT_AUDIT+'%').order('created_at',{ascending:false});
  if(rows.error)throw new Error('Historique des réattributions inaccessible.');
  return (rows.data??[]).flatMap(row=>{const entry=readCalendarAssignment(row.action);if(!entry||entry.state!=='completed'||(data.eventId&&entry.eventId!==data.eventId))return [];if(!admin&&entry.source!==own&&entry.target!==own)return [];const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date(entry.start));if((data.from&&date<data.from)||(data.until&&date>data.until))return [];return [{...entry,id:row.id,actor:row.actor_name,at:row.created_at}];});
});