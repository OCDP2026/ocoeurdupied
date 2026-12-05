import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

function normalizeHistoryName(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
}

export const getPatientActionHistory = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid().optional(), patientId: z.string().uuid().optional() }).refine(d => d.bookingId || d.patientId).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const entries: { id: string; actor: string; action: string; at: string; detail: string }[] = [];
    let identity: { last: string; first: string; birth: string } | null = null;
    let patientCreated: { at: string; doctoranytime: boolean } | null = null;
    if (data.bookingId) {
      const r = await db.from('bookings').select('last_name,first_name,birth_date').eq('id', data.bookingId).single();
      if (r.error || !r.data) throw new Error('Historique inaccessible.');
      identity = { last: r.data.last_name, first: r.data.first_name, birth: r.data.birth_date };
    }
    if (data.patientId) {
      const r = await db.from('team_patients').select('record,created_at').eq('id', data.patientId).single();
      if (r.error || !r.data) throw new Error('Historique inaccessible.');
      const record = z.object({ nom: z.string(), prenom: z.string(), naissance: z.string(), source: z.object({ kind: z.string() }).optional() }).parse(r.data.record);
      identity = { last: record.nom, first: record.prenom, birth: record.naissance };
      patientCreated = { at: r.data.created_at, doctoranytime: record.source?.kind === 'doctoranytime' };
    }
    if (!identity) return entries;
    // Exact identity (plus 1900-01-01 unknown-birth imports), with every source still filtered by the caller's RLS.
    const birthCandidates = identity.birth && identity.birth !== '1900-01-01' ? [identity.birth, '1900-01-01'] : ['1900-01-01'];
    const sources = await db.from('bookings').select('id,last_name,first_name,created_at,origin,starts_at').in('birth_date', birthCandidates);
    if (sources.error) throw new Error('Historique des rendez-vous inaccessible.');
    const targetLast = normalizeHistoryName(identity.last);
    const targetFirst = normalizeHistoryName(identity.first);
    const matchedSources = (sources.data ?? []).filter(b => {
      const last = normalizeHistoryName(b.last_name);
      const first = normalizeHistoryName(b.first_name);
      return (last === targetLast && first === targetFirst) || (last === targetFirst && first === targetLast);
    });
    const ids = matchedSources.map(b => b.id);
    if (ids.length) {
      const r = await db.from('booking_history').select('id,booking_id,action,actor_name,created_at,change_reason,old_start,new_start,old_practitioner,new_practitioner').in('booking_id', ids).order('created_at', { ascending: false });
      if (r.error) throw new Error('Historique des actions inaccessible.');
      const sourceById = new Map(matchedSources.map(source => [source.id, source]));
      const creationTraced = new Set<string>();
      entries.push(...(r.data ?? []).map(h => {
        const source = sourceById.get(h.booking_id);
        const creation = h.action.toLowerCase() === 'création';
        if (creation) creationTraced.add(h.booking_id);
        const externalArrival = creation && (source?.origin === 'doctoranytime' || source?.origin === 'timetree');
        return { id: h.id, actor: h.actor_name, action: externalArrival ? 'Arrivée dans l’agenda équipe' : h.old_practitioner && h.new_practitioner && h.old_practitioner !== h.new_practitioner ? 'Réattribution' : h.action, at: h.created_at, detail: [h.change_reason, h.old_practitioner && h.new_practitioner && h.old_practitioner !== h.new_practitioner ? `Praticienne : ${h.old_practitioner} → ${h.new_practitioner}` : '', h.new_start ? `RDV : ${new Date(h.new_start).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels' })}` : '', externalArrival ? `Provenance : ${source?.origin === 'doctoranytime' ? 'Doctoranytime' : 'TimeTree'}` : ''].filter(Boolean).join(' · ') };
      }));
      for (const source of matchedSources) {
        if ((source.origin !== 'doctoranytime' && source.origin !== 'timetree') || creationTraced.has(source.id)) continue;
        entries.push({ id: `arrival-${source.id}`, actor: source.origin === 'doctoranytime' ? 'Doctoranytime' : 'TimeTree', action: 'Arrivée dans l’agenda équipe', at: source.created_at, detail: `RDV : ${new Date(source.starts_at).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels' })} · Provenance enregistrée, heure de réception externe non connue` });
      }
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
      if (patientCreated) entries.push({ id: `patient-created-${data.patientId}`, actor: patientCreated.doctoranytime ? 'Doctoranytime' : 'Ô Cœur du Pied', action: patientCreated.doctoranytime ? 'Réception Doctoranytime et création de la fiche à compléter' : 'Création de la fiche patient', at: patientCreated.at, detail: patientCreated.doctoranytime ? 'Heure enregistrée à la création de la fiche dans l’application.' : '' });
      const r = await db.from('team_patient_revisions').select('id,actor_id,recorded_at').eq('patient_id', data.patientId);
      if (r.error) throw new Error('Historique de la fiche inaccessible.');
      const members = await db.from('team_members').select('user_id,display_name');
      if (members.error) throw new Error('Auteurs inaccessibles.');
      entries.push(...(r.data ?? []).map(h => ({ id: h.id, actor: members.data?.find(m => m.user_id === h.actor_id)?.display_name ?? 'Auteur non renseigné', action: 'Enregistrement de la fiche patient', at: h.recorded_at, detail: '' })));
    }
    return entries.sort((a, b) => b.at.localeCompare(a.at));
  });