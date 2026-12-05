import type { Patient } from '@/lib/anamnesis/model';

export function hasStreetNumber(street: string) {
  return /[\p{L}]/u.test(street) && /(?:^|\s)\d+[a-z]?(?:\s*[-/]\s*\d+[a-z]?)?(?:\s+(?:boîte|boite|bus|bte)\s*[a-z0-9]+)?\s*$/i.test(street);
}

export function patientAddressError(patient: Pick<Patient, 'adresse' | 'cp' | 'commune'>): string | null {
  if (!hasStreetNumber(patient.adresse)) return 'Veuillez entrer le numéro de l’adresse.';
  if (!/^[1-9]\d{3}$/.test(patient.cp ?? '') || (patient.commune ?? '').trim().length < 2) return 'L’adresse est incomplète : renseignez le code postal et la commune.';
  return null;
}

export function patientAddressSaveError(patient: Pick<Patient, 'adresse' | 'cp' | 'commune' | 'ficheACompleter' | 'source'>): string | null {
  // Doctoranytime ne transmet pas toujours l’adresse : la fiche reste à compléter, sans bloquer sa création.
  if (patient.ficheACompleter && patient.source?.kind === 'doctoranytime') return null;
  return patientAddressError(patient);
}

export function canDeletePatient(adminView: boolean) { return adminView; }

/** An incomplete address never changes a booked home visit into a cabinet appointment. */
export function knownPatientLocation(location: string): 'cabinet' | 'domicile' {
  return location === 'domicile' ? 'domicile' : 'cabinet';
}