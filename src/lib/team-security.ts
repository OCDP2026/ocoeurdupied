export const PHOTO_LINK_SECONDS = 300;
export type TeamRole = 'admin' | 'responsable' | 'praticienne' | 'renfort';
export function clinicalAllowed(roles: readonly string[], assigned: boolean, shared: boolean) {
  if (roles.includes('responsable')) return true;
  if (roles.includes('admin')) return false;
  return (roles.includes('praticienne') || roles.includes('renfort')) && (assigned || shared);
}
export function shareIsActive(start: number, end: number | null, revoked: boolean, consent: boolean, now: number) {
  return consent && !revoked && start <= now && (end === null || end > now);
}