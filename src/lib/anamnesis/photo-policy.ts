import type { Visit } from './model';

export const BEFORE_PHOTO_TITLES = ['Avant', 'Arrière', 'Voûte plantaire (dessus)', 'Dessous', 'Gauche', 'Droit', '', ''] as const;
export const AFTER_PHOTO_TITLES = ['', '', '', '', '', '', '', ''] as const;
export function photoAcceptanceError(result: { humanFoot: boolean; matchesView: boolean; usable: boolean; reason: string }): string | null {
  if (!result.humanFoot) return 'Cette photo ne montre pas un pied humain. Veuillez reprendre la photo du pied du patient.';
  if (!result.matchesView) return `La photo ne correspond pas à la vue indiquée. ${result.reason} Veuillez reprendre la photo.`;
  if (!result.usable) return `La photo ne permet pas de vérifier la vue du pied. ${result.reason} Veuillez reprendre une photo nette et bien cadrée.`;
  return null;
}
export function photoConsentError(visits: Visit[]): string | null {
  for (const v of visits) {
    if (![...v.photosAvant, ...v.photosApres, ...v.photosPansement].length) continue;
    if (!v.photoConsent?.granted || !v.photoConsent.method.trim() || !v.photoConsent.at || !v.photoConsent.practitioner.trim())
      return 'Renseignez l’autorisation du patient, sa méthode, sa date et la praticienne avant d’enregistrer les photos.';
  }
  return null;
}