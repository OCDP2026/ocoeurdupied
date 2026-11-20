import type { Visit } from './model';

export const BEFORE_PHOTO_TITLES = ['Avant', 'Arrière', 'Voûte plantaire (dessus)', 'Dessous', 'Gauche', 'Droit', '', ''] as const;
export function photoConsentError(visits: Visit[]): string | null {
  for (const v of visits) {
    if (![...v.photosAvant, ...v.photosApres, ...v.photosPansement].length) continue;
    if (!v.photoConsent?.granted || !v.photoConsent.method.trim() || !v.photoConsent.at || !v.photoConsent.practitioner.trim())
      return 'Renseignez l’autorisation du patient, sa méthode, sa date et la praticienne avant d’enregistrer les photos.';
  }
  return null;
}