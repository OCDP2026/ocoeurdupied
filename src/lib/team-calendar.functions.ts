import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { isoDateTimeInput } from './iso-datetime';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { ExternalCalendarEvent } from './patient-calendar';
import { canEditCalendarUnavailability, canReadTeamCalendarOccurrence, isCalendarUnavailability } from './external-calendar-policy';
import { isCalendarHolidayLabel } from './accounting-review';
import { availabilityCalendarPeriod, availabilityEventId, availabilityOccurrenceDates } from './availability-calendar';
import { careOriginLabel, isRawDoctoranytimeText } from './care-duplicates';
import { extractBelgianPostalCode } from './appointment-title';
import { dropCoveredUnavailabilities } from './unavailability-duplicates';

const names: Record<string, string> = { peggy: 'Peggy', lucie: 'Lucie', sophie: 'Sophie' };

/** Shows the events already typed into the Google/iCal agendas, read-only. Practitioners only see their own agenda. */
export const getTeamCalendarEvents = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), availabilityOnly: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc('is_team_member', { _user_id: context.userId });
    if (!allowed) throw new Error('Votre session a expiré. Reconnectez-vous.');
    const [{ data: admin }, { data: me }] = await Promise.all([
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
      context.supabase.from('team_members').select('display_name').eq('user_id', context.userId).eq('active', true).maybeSingle(),
    ]);
    const timeMin = new Date(Date.parse(`${data.from}T00:00:00Z`) - 7200000).toISOString();
    const timeMax = new Date(Date.parse(`${data.until}T00:00:00Z`) + 86400000 + 7200000).toISOString();
    if (Date.parse(timeMax) - Date.parse(timeMin) > 45 * 86400000) throw new Error('Période trop longue.');
    const { listTeamEvents } = await import('./google-calendar.server');
    let calendar;
    try { calendar = await listTeamEvents(timeMin, timeMax); } catch { calendar={events:[],error:'Les agendas Google ne peuvent pas être lus pour le moment.'}; }
    const events = calendar.events;
    const { data: linked } = await context.supabase.from('bookings').select('id,calendar_event_id,starts_at,ends_at,status,practitioner,origin,referral,location,address,sector,notes,access_notes').gte('starts_at', new Date(Date.parse(timeMin) - 30 * 86400000).toISOString()).lt('starts_at', new Date(Date.parse(timeMax) + 30 * 86400000).toISOString());
    const own = me?.display_name?.toLowerCase();
    const seen = new Set<string>();
    const result: ExternalCalendarEvent[] = [];
    const [{data:windows},{data:members}]=await Promise.all([
      context.supabase.from('availability_windows').select('*').eq('active',true).eq('kind','indisponible'),
      context.supabase.from('team_members').select('id,display_name').eq('active',true),
    ]);
    const localIds=new Set((windows??[]).map(w=>availabilityEventId(w.id)));
    for (const e of events) {
      if(localIds.has(e.id.split('_')[0]??'')||localIds.has((e.iCalUID??'').split('@')[0]??''))continue;
      // Site bookings (and their agenda.ocdp mirror copies ending in "ocdp") are already shown from the database.
      const uid = (e.iCalUID ?? '').split('@')[0] ?? '';
      if (e.holiday || isCalendarHolidayLabel(e.summary ?? '')) continue;
      const source=(linked??[]).find(b=>[b.calendar_event_id,b.id.replaceAll('-','')].some(id=>id&&[e.id,uid,e.id.replace(/ocdp$/,''),uid.replace(/ocdp$/,'')].includes(id)));
      // Never suppress a linked event moved directly in Google: project its live time without silently rewriting the booking.
      // Keep a greyed-out copy on the previous practitioner's calendar after reassignment so she still sees it greyed out.
      const isReassignedGrey = Boolean(source && 'colorId' in e && e.colorId === '8' && e.practitioner && e.practitioner !== source.practitioner.toLowerCase());
      if(source&&!isReassignedGrey&&(source.status==='cancelled'||(Date.parse(source.starts_at)===Date.parse(e.start.dateTime??'')&&Date.parse(source.ends_at)===Date.parse(e.end.dateTime??''))))continue;
      if (!canReadTeamCalendarOccurrence(Boolean(admin), own, e.practitioner, isCalendarUnavailability(e.summary??''), Boolean(data.availabilityOnly))) continue;
      const start = e.start.dateTime ?? e.start.date; const end = e.end.dateTime ?? e.end.date;
      if (!start || !end) continue;
      const key = `${e.iCalUID ?? e.id}|${start}|${e.practitioner ?? ''}`;
      if (seen.has(key)) continue; seen.add(key);
      const sharedOff = Boolean(data.availabilityOnly);
      const eventText = `${e.summary ?? ''} ${sharedOff ? '' : e.description ?? ''}`;
      const originLabel = source ? careOriginLabel(source) : isRawDoctoranytimeText(eventText) || /doctoranytime/i.test(eventText) ? 'D' : 'I';
      const resolvedCp = sharedOff ? '' : (
        extractBelgianPostalCode(e.location)
        || extractBelgianPostalCode(e.summary)
        || extractBelgianPostalCode(e.description)
        || (source ? (extractBelgianPostalCode(source.address) || extractBelgianPostalCode(source.notes) || extractBelgianPostalCode(source.access_notes) || extractBelgianPostalCode(source.address, { allowCityMatch: true })) : '')
      );
      result.push({ id: `ext-${key}`, title: sharedOff ? `Indisponibilité ${names[e.practitioner??'']??''}` : (e.summary ?? '').slice(0, 200), start, end, allDay: !e.start.dateTime,
        practitioner: e.practitioner ? names[e.practitioner] ?? null : null, description: sharedOff ? '' : (e.description ?? '').slice(0, 2000), location: sharedOff ? '' : (e.location ?? '').slice(0, 400), unavailability:isCalendarUnavailability(e.summary??''), originLabel, ...(resolvedCp ? { postalCode: resolvedCp } : {}), ...(e.calendarId&&e.practitioner?{googleEventId:e.id}:{}), ...(!sharedOff&&source?{bookingId:source.id}:{}), ...(isReassignedGrey&&source?{cancelled:true,reassignedTo:source.practitioner}:'colorId' in e&&e.colorId==='8'&&!isCalendarUnavailability(e.summary??'')?{cancelled:true}:{}) });
    }
    for(const w of windows??[]){
      const practitioner=members?.find(m=>m.id===w.member_id)?.display_name;
      if(!practitioner||!canReadTeamCalendarOccurrence(Boolean(admin),own,practitioner,true,Boolean(data.availabilityOnly)))continue;
      for(const date of availabilityOccurrenceDates(w,data.from,data.until)){
        const period=availabilityCalendarPeriod(w,date);if(!period)continue;
        result.push({id:`window-${w.id}-${date}`,localWindowId:w.id,title:`Indisponibilité ${practitioner}`,practitioner,start:period.start.dateTime??period.start.date??'',end:period.end.dateTime??period.end.date??'',allDay:Boolean(period.start.date),description:w.sectors.length?'Indisponibilité limitée aux zones sélectionnées.':'Tous les lieux',location:'',unavailability:true});
      }
    }
    return { events: dropCoveredUnavailabilities(result), error: calendar.error };
  });

export const searchTeamCalendarEvents = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({query:z.string().trim().min(2).max(100)}).parse(d))
  .handler(async({data,context})=>{
    const [{data:allowed},{data:admin},{data:me}]=await Promise.all([
      context.supabase.rpc('is_team_member',{_user_id:context.userId}),
      context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),
      context.supabase.from('team_members').select('display_name').eq('user_id',context.userId).eq('active',true).maybeSingle(),
    ]);
    if(!allowed||(!admin&&!me))throw new Error('Accès refusé.');
    const {searchCalendarEvents}=await import('./google-calendar.server');
    const events=await searchCalendarEvents(data.query,admin?undefined:me?.display_name.toLowerCase());
    return events.filter(e=>!e.holiday&&!isCalendarHolidayLabel(e.summary??'')&&!isCalendarUnavailability(e.summary??'')).map(e=>({id:e.id,title:e.summary??'Rendez-vous',status:e.status??'confirmed',start:e.start.dateTime??e.start.date??'',practitioner:e.practitioner?names[e.practitioner]??'':''}));
  });

export const saveGoogleUnavailability = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.union([z.object({allDay:z.literal(false).optional(),practitioner:z.enum(['peggy','lucie','sophie']),eventId:z.string().min(1).max(1024),start:isoDateTimeInput,end:isoDateTimeInput,expectedStart:isoDateTimeInput,expectedEnd:isoDateTimeInput}),z.object({allDay:z.literal(true),practitioner:z.enum(['peggy','lucie','sophie']),eventId:z.string().min(1).max(1024),start:z.string().date(),end:z.string().date(),expectedStart:z.string().date(),expectedEnd:z.string().date()})]).refine(d=>Date.parse(d.end)>Date.parse(d.start)&&Date.parse(d.end)-Date.parse(d.start)<=62*86400000,'La fin doit suivre le début.').parse(d))
  .handler(async({data,context})=>{
    const [{data:allowed},{data:admin},{data:me}]=await Promise.all([
      context.supabase.rpc('is_team_member',{_user_id:context.userId}),
      context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),
      context.supabase.from('team_members').select('display_name').eq('user_id',context.userId).eq('active',true).maybeSingle(),
    ]);
    if(!allowed||!canEditCalendarUnavailability(Boolean(admin),me?.display_name,data.practitioner))throw new Error('Vous ne pouvez modifier que vos indisponibilités.');
    const {updateCalendarUnavailability}=await import('./google-calendar.server');
    const result=await updateCalendarUnavailability(data.practitioner,data.eventId,data.start,data.end,data.expectedStart,data.expectedEnd,data.allDay===true);
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    const audit=await supabaseAdmin.from('dossier_audit').insert({actor_id:context.userId,actor_name:me?.display_name??'Administration',action:`modification indisponibilité Google · ${data.practitioner} · ${data.start}–${data.end}`});
    if(audit.error)throw new Error('Plage modifiée, mais sa trace n’a pas pu être conservée. Rechargez l’agenda.');
    return result;
  });

export const syncSavedAvailability = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({id:z.string().uuid()}).parse(d))
  .handler(async({data,context})=>{
    const [{data:allowed},{data:admin},{data:me},{data:w,error}]=await Promise.all([
      context.supabase.rpc('is_team_member',{_user_id:context.userId}),
      context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),
      context.supabase.from('team_members').select('display_name').eq('user_id',context.userId).eq('active',true).maybeSingle(),
      context.supabase.from('availability_windows').select('*').eq('id',data.id).single(),
    ]);
    if(error||!w||!allowed)throw new Error('Plage inaccessible.');
    const {data:member}=await context.supabase.from('team_members').select('display_name').eq('id',w.member_id).eq('active',true).single();
    const practitioner=member?.display_name.toLowerCase();
    if(!practitioner||!canEditCalendarUnavailability(Boolean(admin),me?.display_name,practitioner))throw new Error('Vous ne pouvez modifier que vos indisponibilités.');
    const {syncAvailabilityWindow}=await import('./google-calendar.server');
    return syncAvailabilityWindow(practitioner,w);
  });
