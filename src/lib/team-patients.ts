import { supabase } from '@/integrations/supabase/client';
import type { Patient } from '@/lib/anamnesis/model';
import { patientAddressError } from './team-patient-validation';
import { clawLocalisationError } from './anamnesis/podology';
import { photoConsentError } from './anamnesis/photo-policy';

export type ExistingPatientMatch = { kind: 'patient' | 'booking'; id: string | null };
export class PatientExistsError extends Error {
  constructor(public matches: ExistingPatientMatch[]) { super('Patient existe déjà'); }
}
export async function findExistingPatient(patient: Pick<Patient, 'nom' | 'prenom' | 'naissance'>): Promise<ExistingPatientMatch[]> {
  const { data, error } = await supabase.rpc('find_existing_patient', { _last: patient.nom.trim(), _first: patient.prenom.trim(), _birth: patient.naissance });
  if (error) throw new Error('La vérification des patients est indisponible. Réessayez avant d’enregistrer.');
  return (data ?? []) as unknown as ExistingPatientMatch[];
}

/** Enregistre (ou met à jour) une fiche patient d'équipe, même sans rendez-vous. */
export async function saveTeamPatient(patient: Patient, practitioner: string | null | undefined, id?: string): Promise<string> {
  const matches = await findExistingPatient(patient);
  if (!id && matches.length) throw new PatientExistsError(matches);
  const addressError = patientAddressError(patient);
  if (addressError) throw new Error(addressError);
  const clawError = clawLocalisationError(patient.visits);
  if (clawError) throw new Error(clawError);
  const consentError = photoConsentError(patient.visits);
  if (consentError) throw new Error(consentError);
  const row = { record: JSON.parse(JSON.stringify({ ...patient, ficheACompleter: false })), last_name: patient.nom.trim(), first_name: patient.prenom.trim(), practitioner: practitioner ?? null };
  let savedId = id ?? '';
  if (id) {
    const res = await supabase.from('team_patients').update(row, { count: 'exact' }).eq('id', id);
    if (res.error?.code === '23505') throw new PatientExistsError(await findExistingPatient(patient));
    if (res.error || !res.count) throw new Error('La fiche n’a pas pu être enregistrée. Vérifiez les champs puis réessayez.');
  } else {
    const res = await supabase.from('team_patients').insert(row).select('id').single();
    if (res.error?.code === '23505') throw new PatientExistsError(await findExistingPatient(patient));
    if (res.error || !res.data) throw new Error('La fiche n’a pas pu être enregistrée. Vérifiez les champs puis réessayez.');
    savedId = res.data.id;
  }
  if (patient.nom.trim() && patient.prenom.trim() && /^\d{4}-\d{2}-\d{2}$/.test(patient.naissance)) {
    void import('./team-appointments.functions')
      .then(({ ensureStandalonePatientDriveFolder }) =>
        ensureStandalonePatientDriveFolder({ data: { nom: patient.nom.trim(), prenom: patient.prenom.trim(), naissance: patient.naissance } }),
      )
      .catch(() => {});
  }
  return savedId;
}

export async function deleteTeamPatient(id: string) {
  const { error, data } = await supabase.from('team_patients').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Suppression réservée à Admin.');
}
