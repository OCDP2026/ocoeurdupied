import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { ExternalCalendarEvent } from './patient-calendar';

const names: Record<string, string> = { peggy: 'Peggy', lucie: 'Lucie', sophie: 'Sophie' };

/** Shows the events already typed into the Google/iCal agendas, read-only. Practitioners only see their own agenda. */
export const getTeamCalendarEvents = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d))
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
    try { calendar = await listTeamEvents(timeMin, timeMax); } catch { return { events: [] as ExternalCalendarEvent[], error: 'Les agendas Google ne peuvent pas être lus pour le moment.' }; }
    const events = calendar.events;
    const { data: linked } = await context.supabase.from('bookings').select('id,calendar_event_id,starts_at,ends_at,status').gte('starts_at', new Date(Date.parse(timeMin) - 30 * 86400000).toISOString()).lt('starts_at', new Date(Date.parse(timeMax) + 30 * 86400000).toISOString());
    const own = me?.display_name?.toLowerCase();
    const seen = new Set<string>();
    const result: ExternalCalendarEvent[] = [];
    for (const e of events) {
      // Site bookings (and their agenda.ocdp mirror copies ending in "ocdp") are already shown from the database.
      const uid = (e.iCalUID ?? '').split('@')[0] ?? '';
      if (e.holiday) continue;
      const source=(linked??[]).find(b=>[b.calendar_event_id,b.id.replaceAll('-','')].some(id=>id&&[e.id,uid,e.id.replace(/ocdp$/,''),uid.replace(/ocdp$/,'')].includes(id)));
      // Never suppress a linked event moved directly in Google: project its live time without silently rewriting the booking.
      if(source&&(source.status==='cancelled'||(Date.parse(source.starts_at)===Date.parse(e.start.dateTime??'')&&Date.parse(source.ends_at)===Date.parse(e.end.dateTime??''))))continue;
      if (!admin && e.practitioner !== own) continue;
      const start = e.start.dateTime ?? e.start.date; const end = e.end.dateTime ?? e.end.date;
      if (!start || !end) continue;
      const key = `${e.iCalUID ?? e.id}|${start}|${e.practitioner ?? ''}`;
      if (seen.has(key)) continue; seen.add(key);
      result.push({ id: `ext-${key}`, title: (e.summary ?? '').slice(0, 200), start, end, allDay: !e.start.dateTime,
        practitioner: e.practitioner ? names[e.practitioner] ?? null : null, description: (e.description ?? '').slice(0, 2000), location: (e.location ?? '').slice(0, 400), ...(source?{bookingId:source.id}:{}) });
    }
    return { events: result, error: calendar.error };
  });
