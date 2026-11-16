import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { birthDateCandidates, nameSearchText } from './appointment-search';

const querySchema = z.object({ query: z.string().trim().min(2).max(100) });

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
    const text = nameSearchText(data.query);
    const dates = birthDateCandidates(data.query);
    const filters = [
      ...(text ? [`first_name.ilike.%${text}%`, `last_name.ilike.%${text}%`] : []),
      ...dates.map((d) => `birth_date.eq.${d}`),
    ];
    if (!filters.length) return [];
    const { data: rows, error } = await context.supabase
      .from('bookings')
      .select('id,starts_at,practitioner,first_name,last_name,birth_date,status')
      .is('purged_at', null)
      .or(filters.join(','))
      .order('starts_at', { ascending: false })
      .limit(30);
    if (error) throw new Error('La recherche ne peut pas être effectuée.');
    return (rows ?? []).filter((b) => names.includes(b.practitioner.toLowerCase()));
  });
