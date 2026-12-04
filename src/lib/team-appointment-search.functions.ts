import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { birthDateCandidates, nameSearchText, patientMatchesSearch } from './appointment-search';
import { isCalendarHolidayLabel } from './accounting-review';
import type { Patient } from './anamnesis/model';

const querySchema = z.object({ query: z.string().trim().max(100) });

export const searchTeamAppointments = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => querySchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc('is_team_member', { _user_id: context.userId });
    if (accessError || !allowed) throw new Error('Votre session a expiré ou votre accès est refusé. Reconnectez-vous.');
    const [{ data: admin }, { data: members, error: memberError }] = await Promise.all([
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
      context.supabase.from('team_members').select('id,user_id,display_name').eq('active', true),
    ]);
    if (memberError) throw new Error('Les praticiennes ne peuvent pas être chargées.');
    const visible = admin ? members ?? [] : (members ?? []).filter((m) => m.user_id === context.userId);
    const names = visible.map((m) => m.display_name.toLowerCase());
    const text = nameSearchText(data.query).split(/\s+/)[0] ?? '';
    const dates = birthDateCandidates(data.query);
    const filters = [
      ...(text ? [`first_name.ilike.%${text}%`, `last_name.ilike.%${text}%`] : []),
      ...dates.map((d) => `birth_date.eq.${d}`),
    ];
    let request = context.supabase
      .from('bookings')
      .select('id,starts_at,ends_at,practitioner,location,first_name,last_name,birth_date,status,phone,email,address,access_notes')
      .is('purged_at', null)
      .order('starts_at', { ascending: false })
      .limit(500);
    if (filters.length) request = request.or(filters.join(','));
    const [{ data: rows, error }, patients] = await Promise.all([request,context.supabase.from('team_patients').select('id,last_name,first_name,record,practitioner,updated_at')]);
    if (error || patients.error) throw new Error('La recherche ne peut pas être effectuée.');
    const bookingIds = (rows ?? []).map((b) => b.id);
    const historyRes = bookingIds.length
      ? await context.supabase.from('booking_history').select('booking_id,old_practitioner,new_practitioner').is('purged_at', null).in('booking_id', bookingIds)
      : { data: [] };
    const historyByBooking = new Map<string, Set<string>>();
    for (const h of historyRes.data ?? []) {
      const set = historyByBooking.get(h.booking_id) ?? new Set<string>();
      if (h.old_practitioner) set.add(h.old_practitioner.toLowerCase());
      if (h.new_practitioner) set.add(h.new_practitioner.toLowerCase());
      historyByBooking.set(h.booking_id, set);
    }
    const relatedByIdentity = new Map<string, Set<string>>();
    const enrichedBookings = (rows ?? []).map((b) => {
      const related = new Set<string>([b.practitioner.toLowerCase(), ...(historyByBooking.get(b.id) ?? [])]);
      const idKey = `${b.last_name.trim().toLowerCase()}|${b.first_name.trim().toLowerCase()}|${b.birth_date}`;
      const existing = relatedByIdentity.get(idKey) ?? new Set<string>();
      for (const p of related) existing.add(p);
      relatedByIdentity.set(idKey, existing);
      return { ...b, related_practitioners: [...related] };
    });
    const saved=(patients.data??[]).map(p=>{
      const r=p.record as unknown as Patient;
      const idKey = `${p.last_name.trim().toLowerCase()}|${p.first_name.trim().toLowerCase()}|${r.naissance ?? ''}`;
      const related = new Set<string>([...(p.practitioner ? [p.practitioner.toLowerCase()] : []), ...(relatedByIdentity.get(idKey) ?? [])]);
      return {id:`patient-${p.id}`,last_name:p.last_name,first_name:p.first_name,birth_date:r.naissance,practitioner:p.practitioner??'',related_practitioners:[...related],location:'cabinet',starts_at:p.updated_at,ends_at:null as string|null,status:'saved',phone:r.tel,email:r.email||null,address:[r.adresse,r.cp,r.commune].filter(Boolean).join(', '),access_notes:r.adresseInfo||null};
    });
    return [...enrichedBookings,...saved].filter((b) => !isCalendarHolidayLabel(`${b.last_name} ${b.first_name}`) && (admin || b.related_practitioners.some((p) => names.includes(p))) && patientMatchesSearch(b.last_name,b.first_name,b.birth_date,data.query));
  });

/** Known patients include saved identities without any appointment; RLS remains the read boundary. */
export const searchKnownPatients = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ query: z.string().trim().min(2).max(100) }).parse(d))
  .handler(async ({ data, context }) => {
    const allowed = await context.supabase.rpc('is_team_member', { _user_id: context.userId });
    if (allowed.error || !allowed.data) throw new Error('Accès refusé.');
    const [patients, bookings, admin, members] = await Promise.all([
      context.supabase.from('team_patients').select('id,last_name,first_name,record,practitioner,updated_at'),
      context.supabase.from('bookings').select('id,last_name,first_name,birth_date,practitioner,starts_at,status').is('purged_at',null).order('starts_at',{ascending:false}),
      context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),
      context.supabase.from('team_members').select('display_name').eq('user_id',context.userId).eq('active',true),
    ]);
    if (patients.error || bookings.error || members.error) throw new Error('Recherche indisponible.');
    const names = (members.data ?? []).map(m=>m.display_name.toLowerCase());
    const bookingIds = (bookings.data ?? []).map((b) => b.id);
    const historyRes = bookingIds.length
      ? await context.supabase.from('booking_history').select('booking_id,old_practitioner,new_practitioner').is('purged_at', null).in('booking_id', bookingIds)
      : { data: [] };
    const historyByBooking = new Map<string, Set<string>>();
    for (const h of historyRes.data ?? []) {
      const set = historyByBooking.get(h.booking_id) ?? new Set<string>();
      if (h.old_practitioner) set.add(h.old_practitioner.toLowerCase());
      if (h.new_practitioner) set.add(h.new_practitioner.toLowerCase());
      historyByBooking.set(h.booking_id, set);
    }
    const relatedByIdentity = new Map<string, Set<string>>();
    const bookingRows = (bookings.data ?? []).map((b) => {
      const related = new Set<string>([b.practitioner.toLowerCase(), ...(historyByBooking.get(b.id) ?? [])]);
      const idKey = `${b.last_name.trim().toLowerCase()}|${b.first_name.trim().toLowerCase()}|${b.birth_date}`;
      const existing = relatedByIdentity.get(idKey) ?? new Set<string>();
      for (const p of related) existing.add(p);
      relatedByIdentity.set(idKey, existing);
      return { ...b, related_practitioners: [...related] };
    });
    const standalone = (patients.data ?? []).map(p=>{
      const birth = (p.record as unknown as Patient).naissance ?? '';
      const idKey = `${p.last_name.trim().toLowerCase()}|${p.first_name.trim().toLowerCase()}|${birth}`;
      const related = new Set<string>([...(p.practitioner ? [p.practitioner.toLowerCase()] : []), ...(relatedByIdentity.get(idKey) ?? [])]);
      return {id:`patient-${p.id}`,last_name:p.last_name,first_name:p.first_name,birth_date:birth,practitioner:p.practitioner??'',related_practitioners:[...related],starts_at:p.updated_at,status:'saved'};
    });
    return [...standalone,...bookingRows].filter(p=>!isCalendarHolidayLabel(`${p.last_name} ${p.first_name}`)&&(admin.data||p.related_practitioners.some(r=>names.includes(r)))&&patientMatchesSearch(p.last_name,p.first_name,p.birth_date,data.query));
  });
