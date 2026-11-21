import { createServerOnlyFn } from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { Patient } from './anamnesis/model';

/** Aggregate for display/export only: originals and their optimistic versions remain independent. */
export const patientDossierHistory = createServerOnlyFn(async (p: Patient, client: SupabaseClient<Database>, currentBookingId: string) => {
  const r = await client.from('bookings').select('id').ilike('last_name',p.nom.replace(/[%_]/g,'\\$&')).ilike('first_name',p.prenom.replace(/[%_]/g,'\\$&')).eq('birth_date',p.naissance);
  if (r.error) throw new Error('Historique indisponible.');
  const sources = await Promise.all((r.data??[]).filter(b=>b.id!==currentBookingId).map(async b=>{
    const record = await client.rpc('read_clinical_dossier',{_booking_id:b.id});
    if(record.error||!record.data)return [];
    return ((record.data as unknown as {record:{dossier:Patient}|null}).record?.dossier.visits??[]).map(v=>({...v,id:`${b.id}-${v.id}`}));
  }));
  return {...p,visits:[...p.visits,...sources.flat()].sort((a,b)=>a.date.localeCompare(b.date))};
});