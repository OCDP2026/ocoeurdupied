// Admin-only permanent deletion archive in Drive: a private folder named « Suppression définitive ».
const GATEWAY='https://connector-gateway.lovable.dev/google_drive';
export const DELETION_FOLDER_NAME='Suppression définitive';
export const ACTIVITY_SHARES=['sophie.lincz1310@gmail.com','sophielincz.ocdp@gmail.com','agenda.ocdp@gmail.com','admin.ocdp@gmail.com','info.ocdp@gmail.com'];
async function request(path:string,init?:RequestInit){
  const key=process.env['GOOGLE_DRIVE_API_KEY'],gw=process.env['LOVABLE_API_KEY'];
  if(!key||!gw)throw new Error('Drive non connecté');
  const r=await fetch(`${GATEWAY}${path}`,{...init,headers:{Authorization:`Bearer ${gw}`,'X-Connection-Api-Key':key,...init?.headers}});
  if(!r.ok){await r.text();throw new Error(`Google Drive [${r.status}]`);}
  return r;
}
async function permanentDeletionFolder(){
  const byProp=`trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='ocdp' and value='permanent-deletions' }`;
  const found=(await (await request(`/drive/v3/files?q=${encodeURIComponent(byProp)}&fields=files(id)&pageSize=1`)).json()).files?.[0]?.id as string|undefined;
  if(found)return found;
  const byName=`trashed = false and mimeType = 'application/vnd.google-apps.folder' and name = '${DELETION_FOLDER_NAME}'`;
  const existing=(await (await request(`/drive/v3/files?q=${encodeURIComponent(byName)}&fields=files(id)&pageSize=1`)).json()).files?.[0]?.id as string|undefined;
  if(existing)return existing;
  const id=(await (await request('/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:DELETION_FOLDER_NAME,mimeType:'application/vnd.google-apps.folder',appProperties:{ocdp:'permanent-deletions'}})})).json()).id as string;
  for(const email of ACTIVITY_SHARES){
    try{await request(`/drive/v3/files/${id}/permissions?sendNotificationEmail=false`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'user',role:'writer',emailAddress:email})});}catch{}
  }
  return id;
}
async function uploadArchiveDoc(name:string,text:string):Promise<boolean>{
  try{
    const parent=await permanentDeletionFolder();
    const boundary=`ocdp_${crypto.randomUUID()}`;
    const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name,parents:[parent],mimeType:'application/vnd.google-apps.document'})}\r\n--${boundary}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${text}\r\n--${boundary}--\r\n`;
    await request('/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});
    return true;
  }catch{return false;}
}
const when=(s:string|null|undefined)=>s?new Date(s).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'}):'—';

export async function logPurgedBooking(entry:{practitioner:string;starts_at:string;location:string;last_name:string;first_name:string;birth_date:string;previous_status?:string|null;cancelled_at:string|null;change_reason:string|null;reason:string}):Promise<boolean>{
  const text=[
    'Suppression définitive d’un rendez-vous',
    `Supprimé le : ${when(new Date().toISOString())} (Vue Admin)`,
    `Raison de la suppression : ${entry.reason}`,
    '',
    `Praticienne : ${entry.practitioner}`,
    `Rendez-vous prévu : ${when(entry.starts_at)} · ${entry.location==='domicile'?'Domicile':'Cabinet'}`,
    `Statut avant suppression : ${entry.previous_status==='cancelled'?'Annulé':'Confirmé'}`,
    `Patient : ${entry.last_name} ${entry.first_name} (${entry.birth_date})`,
    `Annulé le : ${when(entry.cancelled_at)}`,
    `Raison précédente : ${entry.change_reason??'—'}`,
  ].join('\n');
  const name=`${entry.starts_at.slice(0,10)} – RDV – ${entry.practitioner} – ${entry.last_name} ${entry.first_name}`;
  return uploadArchiveDoc(name,text);
}

export async function logPurgedMovedCard(entry:{practitioner:string;old_start:string|null;new_start:string|null;last_name:string;first_name:string;birth_date:string;reason:string}):Promise<boolean>{
  const text=[
    'Suppression définitive d’un ancien créneau déplacé (carte grise)',
    `Supprimé le : ${when(new Date().toISOString())} (Vue Admin)`,
    `Raison de la suppression : ${entry.reason}`,
    '',
    `Praticienne : ${entry.practitioner}`,
    `Patient : ${entry.last_name} ${entry.first_name} (${entry.birth_date||'—'})`,
    `Ancien créneau : ${when(entry.old_start)}`,
    `Nouveau créneau : ${when(entry.new_start)}`,
  ].join('\n');
  const day=(entry.old_start??new Date().toISOString()).slice(0,10);
  const name=`${day} – RDV déplacé – ${entry.practitioner} – ${entry.last_name} ${entry.first_name}`;
  return uploadArchiveDoc(name,text);
}

export async function logPurgedExternalEvent(entry:{practitioner:string;title:string;start:string;end:string;location?:string;reason:string}):Promise<boolean>{
  const text=[
    'Suppression définitive d’un événement Google Agenda',
    `Supprimé le : ${when(new Date().toISOString())} (Vue Admin)`,
    `Raison de la suppression : ${entry.reason}`,
    '',
    `Praticienne : ${entry.practitioner}`,
    `Titre : ${entry.title}`,
    `Début : ${when(entry.start)}`,
    `Fin : ${when(entry.end)}`,
    `Lieu : ${entry.location||'—'}`,
  ].join('\n');
  const name=`${entry.start.slice(0,10)} – Agenda Google – ${entry.practitioner} – ${entry.title.slice(0,60)}`;
  return uploadArchiveDoc(name,text);
}

export async function logPurgedPatientDossier(entry:{identity:{last_name:string;first_name:string;birth_date:string;practitioner:string};reason:string;standalone_records:unknown[];bookings:unknown[];dossiers:unknown[]}):Promise<boolean>{
  const {identity}=entry;
  const text=[
    'Suppression définitive d’un dossier patient',
    `Supprimé le : ${when(new Date().toISOString())} (Vue Admin)`,
    `Raison de la suppression : ${entry.reason}`,
    '',
    `Patient : ${identity.last_name} ${identity.first_name}`,
    `Date de naissance : ${identity.birth_date||'—'}`,
    `Praticienne : ${identity.practitioner||'—'}`,
    `Nombre de fiches supprimées : ${entry.standalone_records.length}`,
    `Nombre de rendez-vous retirés : ${entry.bookings.length}`,
    `Nombre de dossiers d’anamnèse archivés : ${entry.dossiers.length}`,
    '',
    '--- ARCHIVE COMPLETE (JSON) ---',
    JSON.stringify({identity,standalone_records:entry.standalone_records,bookings:entry.bookings,dossiers:entry.dossiers},null,2),
  ].join('\n');
  const day=new Date().toISOString().slice(0,10);
  const name=`${day} – Dossier patient – ${identity.last_name.toUpperCase()} ${identity.first_name}${identity.birth_date?` (${identity.birth_date})`:''}`;
  return uploadArchiveDoc(name,text);
}
