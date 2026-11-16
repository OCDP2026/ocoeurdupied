// Admin-only activity log in Drive: a private folder shared only with the cabinet's admin mailboxes.
const GATEWAY='https://connector-gateway.lovable.dev/google_drive';
export const ACTIVITY_SHARES=['agenda.ocdp@gmail.com','info.ocdp@gmail.com'];
async function request(path:string,init?:RequestInit){
  const key=process.env['GOOGLE_DRIVE_API_KEY'],gw=process.env['LOVABLE_API_KEY'];
  if(!key||!gw)throw new Error('Drive non connecté');
  const r=await fetch(`${GATEWAY}${path}`,{...init,headers:{Authorization:`Bearer ${gw}`,'X-Connection-Api-Key':key,...init?.headers}});
  if(!r.ok){await r.text();throw new Error(`Google Drive [${r.status}]`);}
  return r;
}
async function activityFolder(){
  const q=`trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='ocdp' and value='activity-log' }`;
  const found=(await (await request(`/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`)).json()).files?.[0]?.id as string|undefined;
  if(found)return found;
  const id=(await (await request('/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Historique activité praticiennes (admin)',mimeType:'application/vnd.google-apps.folder',appProperties:{ocdp:'activity-log'}})})).json()).id as string;
  for(const email of ACTIVITY_SHARES)await request(`/drive/v3/files/${id}/permissions?sendNotificationEmail=false`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'user',role:'writer',emailAddress:email})});
  return id;
}
export async function logPurgedBooking(entry:{practitioner:string;starts_at:string;location:string;last_name:string;first_name:string;birth_date:string;cancelled_at:string|null;change_reason:string|null;reason:string}):Promise<boolean>{
  try{
    const parent=await activityFolder();
    const when=(s:string|null)=>s?new Date(s).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'}):'—';
    const text=['Suppression d’un rendez-vous annulé',`Supprimé le : ${when(new Date().toISOString())} (administration)`,`Raison de la suppression : ${entry.reason}`,'',`Praticienne : ${entry.practitioner}`,`Rendez-vous prévu : ${when(entry.starts_at)} · ${entry.location==='domicile'?'Domicile':'Cabinet'}`,`Patient : ${entry.last_name} ${entry.first_name} (${entry.birth_date})`,`Annulé le : ${when(entry.cancelled_at)}`,`Raison de l’annulation : ${entry.change_reason??'—'}`,'','L’anamnèse et les documents du patient sont conservés.'].join('\n');
    const boundary=`ocdp_${crypto.randomUUID()}`;
    const name=`${entry.starts_at.slice(0,10)} – ${entry.practitioner} – ${entry.last_name} ${entry.first_name} – suppression`;
    const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name,parents:[parent],mimeType:'application/vnd.google-apps.document'})}\r\n--${boundary}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${text}\r\n--${boundary}--\r\n`;
    await request('/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});
    return true;
  }catch{return false;}
}
