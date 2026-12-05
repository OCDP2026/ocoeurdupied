import { supabase } from '@/integrations/supabase/client';
import type { Patient } from '@/lib/anamnesis/model';
import { patientAddressError, patientAddressSaveError } from './team-patient-validation';
import { clawLocalisationError } from './anamnesis/podology';
import { photoConsentError } from './anamnesis/photo-policy';
import { missingContactPatch } from './doctoranytime-email';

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
  const addressError = patientAddressSaveError(patient);
  if (addressError) throw new Error(addressError);
  const clawError = clawLocalisationError(patient.visits);
  if (clawError) throw new Error(clawError);
  const consentError = photoConsentError(patient.visits);
  if (consentError) throw new Error(consentError);
  const stillIncomplete = patient.source?.kind === 'doctoranytime' && Boolean(patientAddressError(patient));
  const row = { record: JSON.parse(JSON.stringify({ ...patient, ficheACompleter: stillIncomplete })), last_name: patient.nom.trim(), first_name: patient.prenom.trim(), practitioner: practitioner ?? null };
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

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Finds the saved booking dossier or patient fiche matching an unlinked agenda identity (read-only). */
export async function findPhotoFicheMatch(patient: Pick<Patient, 'nom' | 'prenom' | 'naissance'>): Promise<{ kind: 'booking' | 'patient'; id: string } | null> {
  if (!patient.nom.trim() || !patient.prenom.trim() || !ISO_DAY.test(patient.naissance)) return null;
  const matches = await findExistingPatient(patient);
  const hit = matches.find((m) => m.kind === 'patient' && m.id) ?? matches.find((m) => m.id);
  return hit?.id ? { kind: hit.kind, id: hit.id } : null;
}

/** Creates a « Fiche à compléter » for an unlinked agenda appointment so its photos have a protected owner. */
export async function createPendingPhotoFiche(patient: Patient, practitioner: string | null | undefined): Promise<string> {
  const lastName = patient.nom.trim() || 'À compléter';
  const firstName = patient.prenom.trim() || 'À compléter';
  const record = { ...patient, nom: lastName, prenom: firstName, visits: [], ficheACompleter: true };
  const res = await supabase
    .from('team_patients')
    .insert({ record: JSON.parse(JSON.stringify(record)), last_name: lastName, first_name: firstName, practitioner: practitioner ?? null })
    .select('id')
    .single();
  if (res.error?.code === '23505') throw new PatientExistsError(await findExistingPatient(patient));
  if (res.error || !res.data) throw new Error('La fiche patient n’a pas pu être créée pour les photos. Réessayez.');
  return res.data.id;
}

/** Saves photos into a pending fiche without requiring the identity fields it still lacks. */
export async function updatePendingPhotoFiche(id: string, patient: Patient): Promise<void> {
  const res = await supabase
    .from('team_patients')
    .update({ record: JSON.parse(JSON.stringify({ ...patient, ficheACompleter: true })) }, { count: 'exact' })
    .eq('id', id);
  if (res.error || !res.count) throw new Error('Les photos n’ont pas pu être enregistrées dans la fiche. Réessayez.');
}

/** Completes missing phone or e-mail on an existing patient fiche from its agenda event without overwriting filled fields. */
export async function backfillMissingFicheContact(
  id: string,
  current: { tel?: string | null | undefined; email?: string | null | undefined } | null | undefined,
  contact: { phone?: string | null | undefined; email?: string | null | undefined },
): Promise<boolean> {
  if (!missingContactPatch(current, contact)) return false;
  const { data, error } = await supabase.from('team_patients').select('record').eq('id', id).maybeSingle();
  if (error || !data?.record || typeof data.record !== 'object') return false;
  const latest = data.record as Record<string, unknown>;
  const patch = missingContactPatch(latest as { tel?: string | null; email?: string | null }, contact);
  if (!patch) return false;
  const res = await supabase.from('team_patients').update({ record: JSON.parse(JSON.stringify({ ...latest, ...patch })) }, { count: 'exact' }).eq('id', id);
  return !res.error && Boolean(res.count);
}
