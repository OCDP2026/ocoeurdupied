export const CLINICAL_DRIVE_FOLDER = '1WLXG33LHaY0XZSVj1MgPctD1il-ERsHZ';
type Permission = { type?: string; role?: string; permissionDetails?: { inherited?: boolean }[] };
export function privateClinicalFolder(folder: { inheritedPermissionsDisabled?: boolean; permissions?: Permission[] }) {
  if (!folder.permissions) return false;
  return !folder.permissions.some(p => (p.type === 'anyone' || p.type === 'domain') && (
    !folder.inheritedPermissionsDisabled || !p.permissionDetails?.length || p.permissionDetails.some(d => d.inherited !== true)
  ));
}