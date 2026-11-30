import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { CALENDAR_ASSIGNMENT_AUDIT,calendarAssignmentSchema,externalAppointmentEditSchema,readCalendarAssignment } from './calendar-assignment';
import { practitioners } from './booking-rules';
import { canReassignPractitioner } from './practitioner-assignment';
import { isoDateTimeInput } from './iso-datetime';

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
const externalCancelSchema = z.object({
  practitioner: z.enum(['peggy', 'lucie', 'sophie']),
  eventId: z.string().min(1).max(1024),
  expectedStart: isoDateTimeInput,
  reason: z.string().trim().min(1, 'Veuillez préciser le motif de l’annulation.').max(500),
});

/** Cancels a Google Agenda appointment for its own practitioner or an admin: grey and non-blocking, notes and attachments untouched. */
export const cancelExternalAppointment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => externalCancelSchema.parse(d))
  .handler(async ({ data, context }) => {
    const [{ data: member }, { data: admin, error }, actor] = await Promise.all([
      context.supabase.rpc('is_team_member', { _user_id: context.userId }),
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
      context.supabase.from('team_members').select('display_name').eq('user_id', context.userId).eq('active', true).maybeSingle(),
    ]);
    if (!member || error || !canReassignPractitioner(Boolean(admin), actor.data?.display_name, data.practitioner)) {
      throw new Error('Vous pouvez annuler uniquement vos propres rendez-vous.');
    }
    const { getCalendarEvent, patchEvent } = await import('./google-calendar.server');
    const current = await getCalendarEvent(data.practitioner, data.eventId);
    if (current.colorId === '8') return { ok: true, alreadyCancelled: true };
    if (Date.parse(current.start.dateTime ?? current.start.date ?? '') !== Date.parse(data.expectedStart)) {
      throw new Error('Ce rendez-vous a été modifié entre-temps. Rechargez l’agenda.');
    }
    await patchEvent(data.practitioner, data.eventId, { colorId: '8', transparency: 'transparent' });
    const title = (current.summary ?? 'Rendez-vous').split(/\s*\/\s*(?:Phone|Email):/i)[0] ?? 'Rendez-vous';
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const audit = await supabaseAdmin.from('dossier_audit').insert({
      actor_id: context.userId,
      actor_name: actor.data?.display_name ?? 'Administration',
      action: `annulation agenda externe · ${title} · ${data.practitioner} · ${data.expectedStart} · motif : ${data.reason}`,
    });
    if (audit.error) throw new Error('Rendez-vous annulé, mais la trace d’audit n’a pas pu être enregistrée.');
    const { notifyAgendaChange } = await import('./agenda-notification.server');
    await notifyAgendaChange('annulation', crypto.randomUUID(), data.practitioner, data.expectedStart);
    return { ok: true, alreadyCancelled: false };
  });
