/** Browser-safe preset reasons for agenda changes; "Autre" requires typed details. */
export const TEAM_CHANGE_REASONS = ['Demande du patient', 'Patient malade', 'Praticienne indisponible', 'Doublon', 'Erreur d’encodage', 'Changement de lieu', 'Urgence'] as const;
export const PATIENT_CHANGE_REASONS = ['Empêchement personnel', 'Maladie', 'Raison professionnelle', 'Problème de transport', 'Je préfère une autre date'] as const;
export const OTHER_REASON = 'Autre';
export function composeReason(choice: string, details: string): string {
  if (!choice) return '';
  if (choice !== OTHER_REASON) return choice;
  const t = details.trim();
  return t ? `Autre : ${t}`.slice(0, 500) : '';
}
export const PURGE_REASONS = ['Rendez-vous test', 'Doublon', 'Erreur d’encodage', 'Nettoyage de l’agenda'] as const;
