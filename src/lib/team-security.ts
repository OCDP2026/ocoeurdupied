export const PHOTO_LINK_SECONDS = 300;
export type TeamRole = 'admin' | 'responsable' | 'praticienne' | 'renfort';
export function clinicalAllowed(roles: readonly string[], assigned: boolean, shared: boolean) {
  void shared;
  if (roles.includes('admin')) return true;
  return (roles.includes('praticienne') || roles.includes('renfort')) && assigned;
}
export function shareIsActive(start: number, end: number | null, revoked: boolean, consent: boolean, now: number) {
  return consent && !revoked && start <= now && (end === null || end > now);
}