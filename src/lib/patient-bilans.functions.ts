import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Patient } from './anamnesis/model';

export const getPatientBilans = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ nom: z.string().min(1).max(100), prenom: z.string().min(1).max(100), naissance: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const rows = await context.supabase.from('bookings').select('id,last_name,first_name,birth_date').ilike('last_name', data.nom.replace(/[%_]/g, '\\$&')).ilike('first_name', data.prenom.replace(/[%_]/g, '\\$&')).eq('birth_date', data.naissance);
    if (rows.error) throw new Error('Historique indisponible.');
    const results = await Promise.all((rows.data ?? []).map(async b => {
      // The clinical RPC verifies current assignment and audits each read; logistics alone never grant clinical access.
      const r = await context.supabase.rpc('read_clinical_dossier', { _booking_id: b.id });
      if (r.error || !r.data) return [];
      const record = (r.data as unknown as { record: { dossier: Patient } | null }).record;
      return (record?.dossier.visits ?? []).map(v => ({ bookingId: b.id, visitId: v.id, date: v.date }));
    }));
    return results.flat().sort((a, b) => b.date.localeCompare(a.date));
  });