import { supabase } from '@/integrations/supabase/client';
import type { Patient } from '@/lib/anamnesis/model';
import { patientAddressError } from './team-patient-validation';

/** Enregistre (ou met à jour) une fiche patient d'équipe, même sans rendez-vous. */
export async function saveTeamPatient(patient: Patient, practitioner: string | null | undefined, id?: string): Promise<string> {
  const addressError = patientAddressError(patient);
  if (addressError) throw new Error(addressError);
  const row = { record: JSON.parse(JSON.stringify(patient)), last_name: patient.nom.trim(), first_name: patient.prenom.trim(), practitioner: practitioner ?? null };
  const res = id
    ? await supabase.from('team_patients').update(row).eq('id', id).select('id').single()
    : await supabase.from('team_patients').insert(row).select('id').single();
  if (res.error || !res.data) throw new Error('save failed');
  return res.data.id;
}

export async function deleteTeamPatient(id: string) {
  const { error, data } = await supabase.from('team_patients').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Suppression réservée à Admin.');
}
