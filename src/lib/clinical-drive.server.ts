import { CLINICAL_DRIVE_FOLDER, privateClinicalFolder } from './clinical-drive-policy';
import type { SupabaseClient } from '@supabase/supabase-js';
import { legacyFolderMatches, legacyBirthDate } from './legacy-clinical';
const GATEWAY = 'https://connector-gateway.lovable.dev/google_drive';
// Existing dossiers require audited authorization; new-booking copies contain submitted identification only.
export async function archiveNewBooking(bookingId: string, booking: {firstName:string;lastName:string;birthDate:string;address:string;phone:string;email:string;starts:string;practitioner:string;location:string}) {
  const {newPatient,newVisit} = await import('./anamnesis/model');
  return archiveClinicalDossier(bookingId, 1, {...newPatient(),id:bookingId,nom:booking.lastName,prenom:booking.firstName,naissance:booking.birthDate,adresse:booking.address,tel:booking.phone,email:booking.email,visits:[{...newVisit(),id:bookingId,date:booking.starts.slice(0,10),praticienne:booking.practitioner,lieu:booking.location==='domicile'?'Domicile':'Cabinet'}]});
}
function driveRequester() {
  const key = process.env['GOOGLE_DRIVE_API_KEY'];
  const gatewayKey = process.env['LOVABLE_API_KEY'];
  if (!key || !gatewayKey) return null;
  const headers = { Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': key };
  return async function request(path: string, init?: RequestInit) {
    const response = await fetch(`${GATEWAY}${path}`, { ...init, headers: { ...headers, ...init?.headers } });
    if (!response.ok) {
      // Consume provider details without logging patient/file metadata or credentials.
      await response.text();
      throw new Error(`Google Drive [${response.status}] : archivage indisponible.`);
    }
    return response;
  };
}
type DriveRequest = NonNullable<ReturnType<typeof driveRequester>>;
/** Caller has authorized the booking; only submitted identity is used, never clinical fields. */
export async function patientDriveFolderUrl(patient:{nom:string;prenom:string;naissance:string}) {
  const request=driveRequester();if(!request)return null;
  try{const id=await patientFolder(request,patient);return id?`https://drive.google.com/drive/folders/${id}`:null;}catch{return null;}
}
/** Finds or creates the private patient folder (same key for anamnesis, invoices and receipts). */
export async function patientFolder(request: DriveRequest, patient: {nom?:string;prenom?:string;naissance?:string}, verifiedLegacyId?:string) {
  const folder = await (await request(`/drive/v3/files/${CLINICAL_DRIVE_FOLDER}?fields=inheritedPermissionsDisabled,permissions(type,role,permissionDetails)`)).json();
  if (!privateClinicalFolder(folder)) return null;
  const patientKey = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode([patient.nom,patient.prenom,patient.naissance].map(v => (v ?? '').trim().toLowerCase()).join('|'))))).map(v=>v.toString(16).padStart(2,'0')).join('');
  const folderQuery = `'${CLINICAL_DRIVE_FOLDER}' in parents and trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='patient' and value='${patientKey}' }`;
  const folders = await (await request(`/drive/v3/files?q=${encodeURIComponent(folderQuery)}&fields=files(id)&pageSize=1`)).json();
  let parent = folders.files?.[0]?.id as string | undefined;
  if (!parent) {
    const candidates: {id:string;name:string;appProperties?:Record<string,string>}[]=[];
    let token='';
    do {
      const q=`'${CLINICAL_DRIVE_FOLDER}' in parents and trashed=false and mimeType='application/vnd.google-apps.folder'`;
      const page=await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,appProperties),nextPageToken&pageSize=1000${token?`&pageToken=${encodeURIComponent(token)}`:''}`)).json();
      candidates.push(...(page.files ?? []).filter((f:{name:string})=>legacyFolderMatches(f.name,patient)));
      token=page.nextPageToken ?? '';
    } while(token);
    const verified=verifiedLegacyId
      ? candidates.filter(f=>f.id===verifiedLegacyId)
      : candidates.filter(f=>legacyBirthDate(f.name)===patient.naissance);
    // Never create a second folder or guess a birth date when a legacy identity is ambiguous.
    if(!verifiedLegacyId && candidates.length && verified.length!==1)throw new Error('Dossier antérieur à vérifier : date de naissance manquante ou homonymes.');
    parent=verified[0]?.id ?? verifiedLegacyId;
    if(parent){
      const permissions=await (await request(`/drive/v3/files/${parent}?fields=permissions(type,role,permissionDetails)`)).json();
      if(!privateClinicalFolder(permissions))return null;
      await request(`/drive/v3/files/${parent}?fields=id`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:[patient.nom?.toUpperCase(),patient.prenom,patient.naissance].filter(Boolean).join(' - '),appProperties:{...verified[0]?.appProperties,patient:patientKey,source:'ocdp-clinical'}})});
    }
  }
  if (!parent) {
    const created = await (await request('/drive/v3/files?fields=id', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:[patient.nom,patient.prenom,patient.naissance].filter(Boolean).join(' - '),mimeType:'application/vnd.google-apps.folder',parents:[CLINICAL_DRIVE_FOLDER],appProperties:{patient:patientKey,source:'ocdp-clinical'}})})).json();
    parent = created.id;
  }
  if (!parent) return null;
  const permissions = await (await request(`/drive/v3/files/${parent}?fields=permissions(type,role,permissionDetails)`)).json();
  return privateClinicalFolder(permissions) ? parent : null;
}
async function uploadPdf(request: DriveRequest, parent: string, existingId: string | undefined, name: string, appProperties: Record<string,string>, pdf: Uint8Array) {
  const boundary = `ocdp_${crypto.randomUUID()}`;
  const metadata = { name, ...(!existingId?{parents:[parent]}:{}), mimeType:'application/pdf', appProperties };
  const head=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`;
  const body=new Blob([head,pdf as BlobPart,`\r\n--${boundary}--\r\n`]);
  await request(existingId?`/upload/drive/v3/files/${existingId}?uploadType=multipart&fields=id`:'/upload/drive/v3/files?uploadType=multipart&fields=id',{method:existingId?'PATCH':'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});
}
async function uploadBinary(request: DriveRequest, parent: string, name: string, mimeType: string, appProperties: Record<string,string>, bytes: Uint8Array) {
  const boundary = `ocdp_${crypto.randomUUID()}`;
  const metadata = { name, parents:[parent], mimeType, appProperties };
  const head=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`;
  const body=new Blob([head,bytes as BlobPart,`\r\n--${boundary}--\r\n`]);
  await request('/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});
}
export async function archiveCancellationCertificate(
  patient: { nom: string; prenom: string; naissance: string },
  file: { name: string; mimeType: string; bytes: Uint8Array },
  bookingId: string,
): Promise<{ archived: boolean; folderUrl: string | null }> {
  const request = driveRequester();
  if (!request) return { archived: false, folderUrl: null };
  try {
    const parent = await patientFolder(request, patient);
    if (!parent) return { archived: false, folderUrl: null };
    const day = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const ext = file.mimeType === 'application/pdf' ? 'pdf' : file.mimeType === 'image/png' ? 'png' : file.mimeType === 'image/webp' ? 'webp' : 'jpg';
    await uploadBinary(request, parent, `Certificat médical — ${day}.${ext}`, file.mimeType, { booking: bookingId, source: 'ocdp-certificate' }, file.bytes);
    return { archived: true, folderUrl: `https://drive.google.com/drive/folders/${parent}` };
  } catch {
    return { archived: false, folderUrl: null };
  }
}
/** Copies an invoice/receipt PDF into the patient's private Drive folder; one file per document, replaced when its PDF is re-rendered. Caller must have verified access. */
export async function archivePatientDocumentPdf(doc: {id:string;number:string;kind:string;storage_path:string|null}, patient: {nom:string;prenom:string;naissance:string}, pdf: Uint8Array): Promise<boolean> {
  const request = driveRequester();
  if (!request) return false;
  try {
    const parent = await patientFolder(request, patient);
    if (!parent) return false;
    const q = `'${parent}' in parents and trashed = false and appProperties has { key='document' and value='${doc.id}' }`;
    const file = (await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,appProperties)&pageSize=1`)).json()).files?.[0];
    if (file && file.appProperties?.rev === (doc.storage_path ?? '').slice(-60)) return true;
    await uploadPdf(request, parent, file?.id, `${doc.kind==='invoice'?'Facture':'Reçu'} ${doc.number}.pdf`, {document:doc.id,rev:(doc.storage_path ?? '').slice(-60),source:'ocdp-financial'}, pdf);
    return true;
  } catch { return false; }
}
export async function archiveClinicalDossier(bookingId: string, version: number, dossier: unknown, client?: SupabaseClient): Promise<boolean> {
  const request = driveRequester();
  if (!request) return false;
  try {
    const parent = await patientFolder(request, dossier as {nom?:string;prenom?:string;naissance?:string});
    if (!parent) return false;
    const typed = dossier as import('./anamnesis/model').Patient;
    const stamp = typed.updatedAt || typed.createdAt || new Date().toISOString();
    const day = new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp));
    const q = `'${parent}' in parents and trashed = false and appProperties has { key='daily' and value='${bookingId}:${day}' }`;
    const existing = await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,appProperties)&pageSize=1`)).json();
    const file = existing.files?.[0];
    if(file && Number(file.appProperties?.version)>=version)return true;
    const {clinicalPdfWithPhotos}=await import('./clinical-pdf.server');
    const pdf=await clinicalPdfWithPhotos(typed,stamp,client);
    await uploadPdf(request, parent, file?.id, `Anamnèse — ${day}.pdf`, {booking:bookingId,daily:`${bookingId}:${day}`,version:String(version),source:'ocdp-clinical'}, pdf);
    return true;
  } catch {
    return false;
  }
}
