import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { saveGoogleUnavailability } from '@/lib/team-calendar.functions';
import { brusselsToUtc, timeToMinutes } from '@/lib/booking-rules';
import type { ExternalCalendarEvent } from '@/lib/patient-calendar';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

const local = (value:string)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(value)).replace(' ','T');
const utc = (value:string)=>{const [date,time]=value.split('T');if(!date||!time)throw new Error('Date et heure requises.');return new Date(brusselsToUtc(date,timeToMinutes(time))).toISOString();};
export function GoogleUnavailabilityEditor({event,onSaved}:{event:ExternalCalendarEvent;onSaved:()=>void}) {
  const save=useServerFn(saveGoogleUnavailability);
  const [start,setStart]=useState(local(event.start));
  const [end,setEnd]=useState(local(event.end));
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const practitioner=(['peggy','lucie','sophie'] as const).find(n=>n===event.practitioner?.toLowerCase());
  if(!practitioner||!event.googleEventId)return null;
  if(event.allDay)return <AllDayEditor event={event} practitioner={practitioner} onSaved={onSaved}/>;
  return <form className="grid gap-3" onSubmit={async e=>{e.preventDefault();setBusy(true);setMessage('');try{await save({data:{practitioner,eventId:event.googleEventId??'',start:utc(start),end:utc(end),expectedStart:event.start,expectedEnd:event.end}});setMessage('Indisponibilité modifiée dans Google et dans l’application.');onSaved();}catch(error){setMessage(error instanceof Error?error.message:'Modification refusée.');}finally{setBusy(false);}}}>
    <Label htmlFor="google-off-start">Début de l’indisponibilité</Label><Input id="google-off-start" type="datetime-local" required value={start} onChange={e=>setStart(e.target.value)}/>
    <Label htmlFor="google-off-end">Fin de l’indisponibilité</Label><Input id="google-off-end" type="datetime-local" required value={end} onChange={e=>setEnd(e.target.value)}/>
    <p className="text-sm text-muted-foreground">Les copies identiques dans cet agenda sont mises à jour ensemble. Les réglages Doctoranytime restent gérés dans Doctoranytime.</p>
    <Button variant="medical" type="submit" disabled={busy}>{busy?'Enregistrement…':'Enregistrer l’indisponibilité'}</Button>{message&&<p role="status">{message}</p>}
  </form>;
}
const addDays=(d:string,n:number)=>{const x=new Date(`${d.slice(0,10)}T12:00:00Z`);x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
function AllDayEditor({event,practitioner,onSaved}:{event:ExternalCalendarEvent;practitioner:'peggy'|'lucie'|'sophie';onSaved:()=>void}) {
  const save=useServerFn(saveGoogleUnavailability);
  const expectedStart=event.start.slice(0,10), expectedEnd=event.end.slice(0,10);
  const [start,setStart]=useState(expectedStart);
  const [last,setLast]=useState(addDays(expectedEnd,-1));
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  return <form className="grid gap-3" onSubmit={async e=>{e.preventDefault();if(last<start){setMessage('Le dernier jour doit suivre le premier.');return;}setBusy(true);setMessage('');try{await save({data:{allDay:true,practitioner,eventId:event.googleEventId??'',start,end:addDays(last,1),expectedStart,expectedEnd}});setMessage('Indisponibilité modifiée dans Google et dans l’application.');onSaved();}catch(error){setMessage(error instanceof Error?error.message:'Modification refusée.');}finally{setBusy(false);}}}>
    <Label htmlFor="google-off-day-start">Premier jour d’indisponibilité</Label><Input id="google-off-day-start" type="date" required value={start} onChange={e=>setStart(e.target.value)}/>
    <Label htmlFor="google-off-day-end">Dernier jour d’indisponibilité</Label><Input id="google-off-day-end" type="date" required value={last} onChange={e=>setLast(e.target.value)}/>
    <p className="text-sm text-muted-foreground">Journée entière : les copies identiques dans cet agenda sont mises à jour ensemble.</p>
    <Button variant="medical" type="submit" disabled={busy}>{busy?'Enregistrement…':'Enregistrer l’indisponibilité'}</Button>{message&&<p role="status">{message}</p>}
  </form>;
}
