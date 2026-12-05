import { supabase } from '@/integrations/supabase/client';
import type { Patient } from './anamnesis/model';
import { photoConsentError } from './anamnesis/photo-policy';
import { missingPhotoDate } from './anamnesis/photo-gallery';

// Walk the original model without losing fields from Care Compass.
async function transform(value: unknown, photo: (p: Record<string, unknown>) => Promise<Record<string, unknown>>): Promise<unknown> {
  if (Array.isArray(value)) return Promise.all(value.map(v => transform(v, photo)));
  if (!value || typeof value !== 'object') return value;
  const object = value as Record<string, unknown>;
  if (typeof object['id'] === 'string' && (typeof object['data'] === 'string' || typeof object['storagePath'] === 'string')) return photo(object);
  return Object.fromEntries(await Promise.all(Object.entries(object).map(async ([key, v]) => [key, await transform(v, photo)])));
}
export async function storeClinicalPhotos(patient: Patient, bookingId: string): Promise<Patient> {
  const consentError = photoConsentError(patient.visits);
  if (consentError) throw new Error(consentError);
  if (missingPhotoDate(patient.visits)) throw new Error('Veuillez renseigner la date de prise de chaque nouvelle photo.');
  return await transform(patient, async p => {
    if (typeof p['storagePath'] === 'string') return { ...p, data: '' };
    if (typeof p['data'] !== 'string' || !p['data'].startsWith('data:image/')) throw new Error('Photo non valide.');
    const blob = await (await fetch(p['data'])).blob();
    const path = `${bookingId}/${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
    const { error } = await supabase.storage.from('clinical-photos').upload(path, blob, { contentType: blob.type, upsert: false });
    if (error) throw new Error('La photo n’a pas pu être enregistrée. Gardez la fiche ouverte et réessayez.');
    return { ...p, storagePath: path, data: '' };
  }) as Patient;
}
export async function loadClinicalPhotos(patient: Patient): Promise<Patient> {
  return await transform(patient, async p => {
    if (typeof p['storagePath'] !== 'string') return p;
    // Authenticated download re-evaluates current storage policies on every read.
    // Never issue a bearer URL that survives withdrawal of dossier access.
    const { data, error } = await supabase.storage.from('clinical-photos').download(p['storagePath']);
    if (error) {
      const status = String((error as { statusCode?: string | number; status?: string | number }).statusCode ?? (error as { status?: string | number }).status ?? '');
      if (status === '404' || /not\s*found|no\s*such\s*object/i.test(error.message ?? '')) {
        return { ...p, data: '' };
      }
      throw new Error('Une photo ne peut pas être chargée.');
    }
    if (!data) return { ...p, data: '' };
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Photo illisible.'));
      reader.onerror = () => reject(new Error('Photo illisible.'));
      reader.readAsDataURL(data);
    });
    return { ...p, data: image };
  }) as Patient;
}