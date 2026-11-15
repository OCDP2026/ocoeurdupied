import { CLINICAL_DRIVE_FOLDER, privateClinicalFolder } from './clinical-drive-policy';
const GATEWAY = 'https://connector-gateway.lovable.dev/google_drive';
// Called only after audited clinical authorization; never read dossiers using an admin client.
export async function archiveClinicalDossier(bookingId: string, version: number, dossier: unknown): Promise<boolean> {
  const key = process.env['GOOGLE_DRIVE_API_KEY'];
  const gatewayKey = process.env['LOVABLE_API_KEY'];
  if (!key || !gatewayKey) return false;
  const headers = { Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': key };
  async function request(path: string, init?: RequestInit) {
    const response = await fetch(`${GATEWAY}${path}`, { ...init, headers: { ...headers, ...init?.headers } });
    if (!response.ok) {
      // Consume provider details without logging patient/file metadata or credentials.
      await response.text();
      throw new Error(`Google Drive [${response.status}] : archivage indisponible.`);
    }
    return response;
  }
  try {
    const folder = await (await request(`/drive/v3/files/${CLINICAL_DRIVE_FOLDER}?fields=inheritedPermissionsDisabled,permissions(type,role,permissionDetails)`)).json();
    if (!privateClinicalFolder(folder)) return false;
    const q = `'${CLINICAL_DRIVE_FOLDER}' in parents and trashed = false and appProperties has { key='booking' and value='${bookingId}' } and appProperties has { key='version' and value='${version}' }`;
    const existing = await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`)).json();
    if (existing.files?.length) return true;
    const boundary = `ocdp_${crypto.randomUUID()}`;
    const metadata = { name: `Anamnese-${bookingId}-v${version}.json`, parents: [CLINICAL_DRIVE_FOLDER], mimeType: 'application/json', appProperties: { booking: bookingId, version: String(version), source: 'ocdp-clinical' } };
    const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({version,dossier})}\r\n--${boundary}--\r\n`;
    await request('/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
    return true;
  } catch {
    // Local clinical persistence remains successful; a later read/save retries the same version.
    return false;
  }
}