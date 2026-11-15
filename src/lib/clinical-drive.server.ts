import { CLINICAL_DRIVE_FOLDER, privateClinicalFolder } from './clinical-drive-policy';
const GATEWAY = 'https://connector-gateway.lovable.dev/google_drive';
// Existing dossiers require audited authorization; new-booking copies contain submitted identification only.
export async function archiveNewBooking(bookingId: string, booking: {firstName:string;lastName:string;birthDate:string;address:string;phone:string;email:string;starts:string;practitioner:string;location:string}) {
  const {newPatient,newVisit} = await import('./anamnesis/model');
  return archiveClinicalDossier(bookingId, 1, {...newPatient(),id:bookingId,nom:booking.lastName,prenom:booking.firstName,naissance:booking.birthDate,adresse:booking.address,tel:booking.phone,email:booking.email,visits:[{...newVisit(),id:bookingId,date:booking.starts.slice(0,10),praticienne:booking.practitioner,lieu:booking.location==='domicile'?'Domicile':'Cabinet'}]});
}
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
    const patient = dossier as {nom?:string;prenom?:string;naissance?:string};
    const patientKey = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode([patient.nom,patient.prenom,patient.naissance].map(v => (v ?? '').trim().toLowerCase()).join('|'))))).map(v=>v.toString(16).padStart(2,'0')).join('');
    const folderQuery = `'${CLINICAL_DRIVE_FOLDER}' in parents and trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='patient' and value='${patientKey}' }`;
    const folders = await (await request(`/drive/v3/files?q=${encodeURIComponent(folderQuery)}&fields=files(id)&pageSize=1`)).json();
    let parent = folders.files?.[0]?.id as string | undefined;
    if (!parent) {
      const created = await (await request('/drive/v3/files?fields=id', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:[patient.nom,patient.prenom,patient.naissance].filter(Boolean).join(' - '),mimeType:'application/vnd.google-apps.folder',parents:[CLINICAL_DRIVE_FOLDER],appProperties:{patient:patientKey,source:'ocdp-clinical'}})})).json();
      parent = created.id;
    }
    if (!parent) return false;
    const permissions = await (await request(`/drive/v3/files/${parent}?fields=permissions(type,role,permissionDetails)`)).json();
    if (!privateClinicalFolder(permissions)) return false;
    const q = `'${parent}' in parents and trashed = false and appProperties has { key='booking' and value='${bookingId}' } and appProperties has { key='version' and value='${version}' }`;
    const existing = await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`)).json();
    if (existing.files?.length) return true;
    const boundary = `ocdp_${crypto.randomUUID()}`;
    const metadata = { name: `Anamnese-${bookingId}-v${version}.json`, parents: [parent], mimeType: 'application/json', appProperties: { booking: bookingId, version: String(version), source: 'ocdp-clinical' } };
    const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({version,dossier})}\r\n--${boundary}--\r\n`;
    await request('/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
    return true;
  } catch {
    // Local clinical persistence remains successful; a later read/save retries the same version.
    return false;
  }
}