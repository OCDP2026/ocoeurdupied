import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getPatientActionHistory = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid().optional(), patientId: z.string().uuid().optional() }).refine(d => d.bookingId || d.patientId).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const entries: { id: string; actor: string; action: string; at: string; detail: string }[] = [];
    let identity: { last: string; first: string; birth: string } | null = null;
    if (data.bookingId) {
      const r = await db.from('bookings').select('last_name,first_name,birth_date').eq('id', data.bookingId).single();
      if (r.error || !r.data) throw new Error('Historique inaccessible.');
      identity = { last: r.data.last_name, first: r.data.first_name, birth: r.data.birth_date };
    }
    if (data.patientId) {
      const r = await db.from('team_patients').select('record').eq('id', data.patientId).single();
      if (r.error || !r.data) throw new Error('Historique inaccessible.');
      const record = z.object({ nom: z.string(), prenom: z.string(), naissance: z.string() }).parse(r.data.record);
      identity = { last: record.nom, first: record.prenom, birth: record.naissance };
    }
    if (!identity) return entries;
    // Exact identity, with every source still filtered by the caller's RLS.
    const sources = await db.from('bookings').select('id,last_name,first_name').eq('birth_date', identity.birth);
    if (sources.error) throw new Error('Historique des rendez-vous inaccessible.');
    const ids = (sources.data ?? []).filter(b => b.last_name.trim().toLocaleLowerCase() === identity.last.trim().toLocaleLowerCase() && b.first_name.trim().toLocaleLowerCase() === identity.first.trim().toLocaleLowerCase()).map(b => b.id);
    if (ids.length) {
      const r = await db.from('booking_history').select('id,action,actor_name,created_at,change_reason,old_start,new_start').in('booking_id', ids).order('created_at', { ascending: false });
      if (r.error) throw new Error('Historique des actions inaccessible.');
      entries.push(...(r.data ?? []).map(h => ({ id: h.id, actor: h.actor_name, action: h.action, at: h.created_at, detail: [h.change_reason, h.new_start ? `RDV : ${new Date(h.new_start).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels' })}` : ''].filter(Boolean).join(' · ') })));
      for (const id of ids) {
        const access = await db.rpc('can_access_clinical', { _booking_id: id });
        if (access.error) throw new Error('Vérification du dossier interrompue.');
        if (!access.data) continue;
        const revisions = await db.rpc('read_clinical_revisions', { _booking_id: id });
        if (revisions.error) throw new Error('Historique du dossier inaccessible.');
        const parsed = z.array(z.object({ version: z.number(), recorded_at: z.string(), actor_name: z.string() })).parse(revisions.data ?? []);
        entries.push(...parsed.map(r => ({ id: `clinical-${id}-${r.version}`, actor: r.actor_name, action: 'Enregistrement du dossier médical / bilan', at: r.recorded_at, detail: `Version ${r.version}` })));
      }
    }
    if (data.patientId) {
      const r = await db.from('team_patient_revisions').select('id,actor_id,recorded_at').eq('patient_id', data.patientId);
      if (r.error) throw new Error('Historique de la fiche inaccessible.');
      const members = await db.from('team_members').select('user_id,display_name');
      if (members.error) throw new Error('Auteurs inaccessibles.');
      entries.push(...(r.data ?? []).map(h => ({ id: h.id, actor: members.data?.find(m => m.user_id === h.actor_id)?.display_name ?? 'Auteur non renseigné', action: 'Enregistrement de la fiche patient', at: h.recorded_at, detail: '' })));
    }
    return entries.sort((a, b) => b.at.localeCompare(a.at));
  });