import { CLINICAL_DRIVE_FOLDER, privateClinicalFolder } from './clinical-drive-policy';
import type { SupabaseClient } from '@supabase/supabase-js';
const GATEWAY = 'https://connector-gateway.lovable.dev/google_drive';
// Existing dossiers require audited authorization; new-booking copies contain submitted identification only.
export async function archiveNewBooking(bookingId: string, booking: {firstName:string;lastName:string;birthDate:string;address:string;phone:string;email:string;starts:string;practitioner:string;location:string}) {
  const {newPatient,newVisit} = await import('./anamnesis/model');
  return archiveClinicalDossier(bookingId, 1, {...newPatient(),id:bookingId,nom:booking.lastName,prenom:booking.firstName,naissance:booking.birthDate,adresse:booking.address,tel:booking.phone,email:booking.email,visits:[{...newVisit(),id:bookingId,date:booking.starts.slice(0,10),praticienne:booking.practitioner,lieu:booking.location==='domicile'?'Domicile':'Cabinet'}]});
}
export async function archiveClinicalDossier(bookingId: string, version: number, dossier: unknown, client?: SupabaseClient): Promise<boolean> {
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
    const typed = dossier as import('./anamnesis/model').Patient;
    const stamp = typed.updatedAt || typed.createdAt || new Date().toISOString();
    const day = new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp));
    const q = `'${parent}' in parents and trashed = false and appProperties has { key='daily' and value='${bookingId}:${day}' }`;
    const existing = await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,appProperties)&pageSize=1`)).json();
    const file = existing.files?.[0];
    if(file && Number(file.appProperties?.version)>=version)return true;
    const {clinicalPdfWithPhotos}=await import('./clinical-pdf.server');
    const pdf=await clinicalPdfWithPhotos(typed,stamp,client);
    const boundary = `ocdp_${crypto.randomUUID()}`;
    const metadata = { name: `Anamnèse — ${day}.pdf`, ...(!file?{parents:[parent]}:{}), mimeType:'application/pdf', appProperties:{booking:bookingId,daily:`${bookingId}:${day}`,version:String(version),source:'ocdp-clinical'} };
    const head=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`;
    const body=new Blob([head,pdf as BlobPart,`\r\n--${boundary}--\r\n`]);
    await request(file?`/upload/drive/v3/files/${file.id}?uploadType=multipart&fields=id`:'/upload/drive/v3/files?uploadType=multipart&fields=id',{method:file?'PATCH':'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});
    return true;
  } catch {
    return false;
  }
}
