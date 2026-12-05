import type { SupabaseClient } from '@supabase/supabase-js';
import type { Patient } from './anamnesis/model';
import type { Json } from '@/integrations/supabase/types';
import { documentText, importLegacyDocument, legacyVisit, legacyVisitDate, legacyBirthDate, legacyFolderMatches, pickUniqueLegacyFolder, type LegacyFolderOption } from './legacy-clinical';
import { CLINICAL_DRIVE_FOLDER, privateClinicalFolder } from './clinical-drive-policy';
import { patientFolder, archiveClinicalDossier } from './clinical-drive.server';
type Tab = {documentTab?:{body?:{content?:Parameters<typeof documentText>[0]} };childTabs?:Tab[]};
export type LegacyResumeResult = { record: { dossier: Patient; version: number } | null; legacyFolders?: LegacyFolderOption[] };
export async function resumeLegacyClinical(bookingId:string, client:SupabaseClient, result:{record:{dossier:Patient;version:number}|null}, chosenFolderId?:string): Promise<LegacyResumeResult> {
 const access=await client.rpc('can_access_clinical',{_booking_id:bookingId});
 if(access.error||!access.data||!result.record)return result;
 const driveKey=process.env['GOOGLE_DRIVE_API_KEY'],docsKey=process.env['GOOGLE_DOCS_API_KEY'],key=process.env['LOVABLE_API_KEY'];
 if(!driveKey||!docsKey||!key){
  if(chosenFolderId)throw new Error('La reprise des anciennes anamnèses nécessite la connexion Google Docs.');
  return result;
 }
 const request=async(path:string,init?:RequestInit)=>{
  const r=await fetch(`https://connector-gateway.lovable.dev/google_drive${path}`,{...init,headers:{Authorization:`Bearer ${key}`,'X-Connection-Api-Key':driveKey,...init?.headers}});
  if(!r.ok){await r.text();throw new Error(`Google Drive [${r.status}] : reprise indisponible.`);}return r;
 };
 const root=await (await request(`/drive/v3/files/${CLINICAL_DRIVE_FOLDER}?fields=permissions(type,role,permissionDetails),inheritedPermissionsDisabled`)).json();
 if(!privateClinicalFolder(root)){
  if(chosenFolderId)throw new Error('Le dossier patient doit rester privé.');
  return result;
 }
 let patient=result.record.dossier;
 const candidates:LegacyFolderOption[]=[];let token='';
 const explicitOrLinkedId=chosenFolderId||(patient.driveFileId?.startsWith('folder:')?patient.driveFileId.slice('folder:'.length):undefined);
 if(explicitOrLinkedId){
  // Team-confirmed folder: must sit directly in the private patient root.
  const meta=await (await request(`/drive/v3/files/${encodeURIComponent(explicitOrLinkedId)}?fields=id,name,parents,mimeType,trashed`)).json();
  if(meta.trashed||meta.mimeType!=='application/vnd.google-apps.folder'||!(meta.parents??[]).includes(CLINICAL_DRIVE_FOLDER)){
   if(chosenFolderId)throw new Error('Ce dossier ne fait pas partie du Drive « Dossier Patient ».');
   return result;
  }
  candidates.push({id:meta.id,name:meta.name});
 } else do {
  const q=`'${CLINICAL_DRIVE_FOLDER}' in parents and trashed=false and mimeType='application/vnd.google-apps.folder'`;
  const page=await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name),nextPageToken&pageSize=1000${token?`&pageToken=${encodeURIComponent(token)}`:''}`)).json();
  candidates.push(...(page.files ?? []).filter((f:{name:string})=>legacyFolderMatches(f.name,patient)));token=page.nextPageToken ?? '';
 }while(token);
 const picked=pickUniqueLegacyFolder(candidates,patient);
 if(!chosenFolderId&&picked.ambiguous.length>1)return {...result,legacyFolders:picked.ambiguous};
 const candidate=picked.chosen;if(!candidate)return result;
 if(patient.driveFileId===`folder:${candidate.id}`){
  await patientFolder(request,patient,candidate.id);
  const merged=await importVisitFolders(request,candidate.id,patient,bookingId,client);
  if(merged===patient)return result;
  const saved=await client.rpc('write_clinical_dossier',{_booking_id:bookingId,_version:result.record.version,_dossier:merged as unknown as Json});
  if(saved.error||!saved.data)throw new Error('La fiche a changé pendant la reprise. Rechargez-la.');
  await archiveClinicalDossier(bookingId,saved.data,merged,client);
  return {...result,record:{dossier:merged,version:saved.data}};
 }
 const permissions=await (await request(`/drive/v3/files/${candidate.id}?fields=permissions(type,role,permissionDetails)`)).json();
 if(!privateClinicalFolder(permissions)){
  if(chosenFolderId)throw new Error('L’ancienne anamnèse doit être privée avant sa reprise.');
  return result;
 }
 const q=`'${candidate.id}' in parents and trashed=false and mimeType='application/vnd.google-apps.document'`;
 const files=await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name),nextPageToken&pageSize=1000`)).json();
 if(files.nextPageToken){
  if(chosenFolderId)throw new Error('Dossier volumineux : reprise à vérifier.');
  return {...result,legacyFolders:[candidate]};
 }
 const realPatientBirth=/^\d{4}-\d{2}-\d{2}$/.test(patient.naissance??'')&&patient.naissance!=='1900-01-01'?patient.naissance:'';
 let verified=!!chosenFolderId||Boolean(realPatientBirth&&legacyBirthDate(candidate.name)===realPatientBirth);
 const originals:{id:string;name:string;text:string}[]=[];
 for(const file of files.files ?? []){
  const r=await fetch(`https://connector-gateway.lovable.dev/google_docs/v1/documents/${file.id}?includeTabsContent=true`,{headers:{Authorization:`Bearer ${key}`,'X-Connection-Api-Key':docsKey}});
  if(!r.ok){await r.text();throw new Error(`Google Docs [${r.status}] : reprise indisponible.`);}
  const doc=await r.json();
  const tabText=(tabs:Tab[]):string=>tabs.map(t=>documentText(t.documentTab?.body?.content ?? [])+tabText(t.childTabs ?? [])).join('\n');
  const text=tabText(doc.tabs ?? []) || documentText(doc.body?.content ?? []);
  const birth=text.match(/(?:\bDN\b|Date de naissance)\s*[|:\s]+(\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2}))/i)?.[1];
  if(birth && realPatientBirth && legacyBirthDate(birth)!==realPatientBirth){
   if(chosenFolderId)throw new Error('La date de naissance de l’ancienne anamnèse ne correspond pas : reprise arrêtée.');
   return {...result,legacyFolders:[candidate]};
  }
  if(birth&&realPatientBirth)verified=true;
  originals.push({...file,text});
 }
 if(!verified){
  if(chosenFolderId)throw new Error('Date de naissance manquante dans l’ancien dossier : vérification nécessaire, aucun doublon créé.');
  return {...result,legacyFolders:[candidate]};
 }
 for(const original of originals)patient=importLegacyDocument(original.text,patient,original.id);
 patient=await importVisitFolders(request,candidate.id,patient,bookingId,client);
 patient={...patient,driveFileId:`folder:${candidate.id}`,updatedAt:new Date().toISOString()};
 const saved=await client.rpc('write_clinical_dossier',{_booking_id:bookingId,_version:result.record.version,_dossier:patient as unknown as Json});
 if(saved.error||!saved.data)throw new Error('La fiche a changé pendant la reprise. Rechargez-la.');
 const parent=await patientFolder(request,patient,candidate.id);if(!parent)throw new Error('Classement Drive indisponible.');
 for(const original of originals)await request(`/drive/v3/files/${original.id}?fields=id`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:`Anamnèse antérieure — ${patient.nom.toUpperCase()} ${patient.prenom} — ${patient.naissance}`})});
 await archiveClinicalDossier(bookingId,saved.data,patient,client);
 return {...result,record:{dossier:patient,version:saved.data}};
}
/** Lists the old patient folders so an admin can import them one by one. */
export async function listLegacyFolders() {
 const driveKey=process.env['GOOGLE_DRIVE_API_KEY'],key=process.env['LOVABLE_API_KEY'];
 if(!driveKey||!key)throw new Error('Connexion Google Drive indisponible.');
 const folders:{id:string;name:string;suggestedBirthDate:string}[]=[];let token='';
 do{
  const q=`'${CLINICAL_DRIVE_FOLDER}' in parents and trashed=false and mimeType='application/vnd.google-apps.folder'`;
  const r=await fetch(`https://connector-gateway.lovable.dev/google_drive/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=name&fields=files(id,name),nextPageToken&pageSize=1000${token?`&pageToken=${encodeURIComponent(token)}`:''}`,{headers:{Authorization:`Bearer ${key}`,'X-Connection-Api-Key':driveKey}});
  if(!r.ok){await r.text();throw new Error(`Google Drive [${r.status}] : liste indisponible.`);}
  const page=await r.json();
  folders.push(...(page.files??[]).map((f:{id:string;name:string})=>({id:f.id,name:f.name,suggestedBirthDate:legacyBirthDate(f.name)})));token=page.nextPageToken??'';
 }while(token);
 return folders;
}

/** Merges dated visit sub-folders (photos + text notes) once each; photos go to private clinical storage. */
async function importVisitFolders(request:(path:string,init?:RequestInit)=>Promise<Response>,folderId:string,patient:Patient,bookingId:string,client:SupabaseClient):Promise<Patient>{
 const q=`'${folderId}' in parents and trashed=false and mimeType='application/vnd.google-apps.folder'`;
 const subs=((await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=200`)).json()).files??[]) as {id:string;name:string}[];
 const visits=[...patient.visits];let changed=false;
 for(const sub of subs){
  const date=legacyVisitDate(sub.name);if(!date||visits.some(v=>v.id===`drive-visit-${sub.id}`))continue;
  const fq=`'${sub.id}' in parents and trashed=false`;
  const files=((await (await request(`/drive/v3/files?q=${encodeURIComponent(fq)}&fields=files(id,name,mimeType)&pageSize=200`)).json()).files??[]) as {id:string;name:string;mimeType:string}[];
  const photos:{id:string;storagePath:string}[]=[];const notes:string[]=[];
  for(const f of files){
   if(f.mimeType.startsWith('image/')){
    const bytes=await (await request(`/drive/v3/files/${f.id}?alt=media`)).arrayBuffer();
    const path=`${bookingId}/drive-${f.id}.${f.mimeType==='image/png'?'png':f.mimeType==='image/webp'?'webp':'jpg'}`;
    const up=await client.storage.from('clinical-photos').upload(path,bytes,{contentType:f.mimeType,upsert:false});
    if(up.error&&!/exist|duplicate/i.test(up.error.message))throw new Error('Une ancienne photo n’a pas pu être reprise.');
    photos.push({id:`drive-${f.id}`,storagePath:path});
   }else if(f.mimeType==='text/plain'){notes.push((await (await request(`/drive/v3/files/${f.id}?alt=media`)).text()).trim());}
   else if(f.mimeType==='application/vnd.google-apps.document'){notes.push((await (await request(`/drive/v3/files/${f.id}/export?mimeType=text/plain`)).text()).trim());}
  }
  visits.push(legacyVisit(sub.id,date,notes.filter(Boolean).join('\n\n'),photos));changed=true;
 }
 const own=visits.findIndex(v=>!v.id.startsWith('drive-'));
 if(own>0){visits.unshift(...visits.splice(own,1));changed=true;}
 if(!changed)return patient;
 // visits[0] stays the current booking's visit; older Drive visits follow, newest first.
 visits.splice(1,visits.length,...visits.slice(1).sort((a,b)=>(b.date||'').localeCompare(a.date||'')));
 return {...patient,visits,updatedAt:new Date().toISOString()};
}
