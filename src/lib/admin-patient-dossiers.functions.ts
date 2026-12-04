import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Patient } from './anamnesis/model';
import { latestBilan } from './patient-dossier-draft';
import { visitToday } from './anamnesis/visit-details';
import { isCalendarHolidayLabel } from './accounting-review';

export const getAdminPatientDossiers = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ practitioner: z.enum(['Peggy', 'Lucie', 'Sophie']) }).parse(input))
  .handler(async ({ data, context }) => {
    const [member, admin] = await Promise.all([
      context.supabase.rpc('is_team_member', { _user_id: context.userId }),
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
    ]);
    if (member.error || admin.error || !member.data || !admin.data) throw new Error('Cette vue est réservée à l’administration.');
    const bookings: { id: string; first_name: string; last_name: string; birth_date: string; starts_at: string }[] = [];
    for (let offset = 0; ; offset += 500) {
      const result = await context.supabase.from('bookings').select('id,first_name,last_name,birth_date,starts_at').is('purged_at', null).eq('practitioner', data.practitioner).order('starts_at', { ascending: false }).order('id').range(offset, offset + 499);
      if (result.error) throw new Error('Les patients ne peuvent pas être chargés.');
      bookings.push(...(result.data ?? []));
      if ((result.data?.length ?? 0) < 500) break;
    }
    const patients = new Map<string, { bookingId: string; firstName: string; lastName: string; birthDate: string; lastBilan: { date: string; summary: string; bookingId: string } | null; accessible: boolean }>();
    for (const b of bookings) {
      if (isCalendarHolidayLabel(`${b.last_name} ${b.first_name}`)) continue;
      const key = `${b.last_name.trim().toLocaleLowerCase('fr')}|${b.first_name.trim().toLocaleLowerCase('fr')}|${b.birth_date}`;
      let row = patients.get(key);
      if (!row) { row = { bookingId: b.id, firstName: b.first_name, lastName: b.last_name, birthDate: b.birth_date, lastBilan: null, accessible: false }; patients.set(key, row); }
      // Clinical reads remain audited and consent-aware; a logistical admin alone cannot read a dossier.
      const permission = await context.supabase.rpc('can_access_clinical', { _booking_id: b.id });
      if (permission.error || !permission.data) continue;
      const result = await context.supabase.rpc('read_clinical_dossier', { _booking_id: b.id });
      if (result.error) throw new Error('Un dossier ne peut pas être lu. Réessayez.');
      row.accessible = true;
      const record = result.data as unknown as { record: { dossier: Patient } | null };
      const visit = latestBilan(record?.record?.dossier?.visits ?? [], visitToday());
      if (visit && (!row.lastBilan || visit.date > row.lastBilan.date)) {
        row.lastBilan = { date: visit.date, bookingId: b.id, summary: [visit.motifs?.join(', '), visit.motif, visit.actes?.join(', '), visit.planSoin || visit.notes || visit.anamnese].filter(Boolean).join(' · ').slice(0, 1000) || 'Bilan renseigné' };
      }
    }
    return [...patients.values()].sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'fr'));
  });