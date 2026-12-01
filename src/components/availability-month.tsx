import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getTeamCalendarEvents } from '@/lib/team-calendar.functions';
import { availabilityOccurrenceDates } from '@/lib/availability-calendar';
import { monthGridDays, formatMonthHeading } from '@/lib/timetree-agenda';
import { canEditCalendarUnavailability } from '@/lib/external-calendar-policy';
import type { ExternalCalendarEvent } from '@/lib/patient-calendar';
import type { Window } from '@/lib/availability';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';
import { GoogleUnavailabilityEditor } from './google-unavailability-editor';

type Member = { id:string; display_name:string; user_id:string|null };
const kinds:Record<string,string>={cabinet:'Cabinet',domicile:'Domicile',flexible:'Flexible',indisponible:'Indisponible'};
export function AvailabilityMonth({windows,members,selected,admin,userId,selectedMember,onEdit,revision,onSaved}:{windows:Window[];members:Member[];selected:string[];admin:boolean;userId:string;selectedMember?:string|undefined;onEdit:(w:Window)=>void;revision:number;onSaved:()=>void}) {
  const load=useServerFn(getTeamCalendarEvents);
  const [month,setMonth]=useState(()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date()));
  const [external,setExternal]=useState<ExternalCalendarEvent[]>([]);
  const [error,setError]=useState('');
  const [opened,setOpened]=useState<ExternalCalendarEvent|null>(null);
  const [reload,setReload]=useState(0);
  const days=monthGridDays(month);
  const from=days[0]?.iso??month, until=days.at(-1)?.iso??month;
  const own=members.find(m=>selectedMember?m.id===selectedMember:m.user_id===userId)?.display_name;
  useEffect(()=>{let active=true;void load({data:{from,until,availabilityOnly:true}}).then(r=>{if(active){setExternal(r.events.filter(e=>!e.localWindowId));setError(r.error);}}).catch(()=>{if(active)setError('Les indisponibilités Google ne peuvent pas être lues pour le moment.');});return()=>{active=false;};},[from,until,load,revision,reload]);
  const shift=(n:number)=>{const d=new Date(`${month.slice(0,7)}-01T12:00:00Z`);d.setUTCMonth(d.getUTCMonth()+n);setMonth(d.toISOString().slice(0,10));};
  return <section className="availability-month" aria-label="Agenda mensuel des disponibilités">
    <div className="availability-month-heading"><Button variant="medicalOutline" size="icon" aria-label="Mois précédent" onClick={()=>shift(-1)}><ChevronLeft/></Button><h3>{formatMonthHeading(month)}</h3><Button variant="medicalOutline" size="icon" aria-label="Mois suivant" onClick={()=>shift(1)}><ChevronRight/></Button></div>
    {error&&<p role="status" className="text-sm text-muted-foreground">{error}</p>}
    <div className="availability-month-weekdays">{['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(d=><span key={d}>{d}</span>)}</div>
    <div className="availability-month-grid">{days.map(d=>{
      const local=windows.filter(w=>w.active&&selected.includes(w.member_id)&&availabilityOccurrenceDates(w,d.iso,d.iso).length);
      const google=external.filter(e=>members.some(m=>selected.includes(m.id)&&m.display_name.toLowerCase()===e.practitioner?.toLowerCase())&&(e.allDay?e.start.slice(0,10)<=d.iso&&e.end.slice(0,10)>d.iso:new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date(e.start))===d.iso));
      return <div className={`availability-month-day${d.inMonth?'':' is-outside'}`} key={d.iso}><time dateTime={d.iso}>{d.dayNum}</time>{local.map(w=>{
        const name=members.find(m=>m.id===w.member_id)?.display_name??'';const allowed=canEditCalendarUnavailability(admin,own,name);
        return <Button key={w.id} variant="ghost" className="availability-month-event planning-person" data-person={name.toLowerCase()} aria-label={`${allowed?'Modifier':'Consulter'} ${name} ${d.iso} ${w.starts.slice(0,5)} ${kinds[w.kind]}`} onClick={()=>{if(allowed)onEdit(w);}}><span>{name} · {w.starts.slice(0,5)}–{w.ends.slice(0,5)}</span><span>{kinds[w.kind]}</span></Button>;
      })}{google.map(e=><Button key={e.id} variant="ghost" className="availability-month-event planning-person" data-person={e.practitioner?.toLowerCase()} onClick={()=>setOpened(e)}><span>{e.practitioner} · {e.allDay?'Journée':new Date(e.start).toLocaleTimeString('fr-BE',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit'})}</span><span>Indisponible</span></Button>)}</div>;
    })}</div>
    <Dialog open={Boolean(opened)} onOpenChange={o=>{if(!o)setOpened(null);}}><DialogContent><DialogTitle>Indisponibilité {opened?.practitioner}</DialogTitle><DialogDescription>{opened?.allDay?'Journée entière':opened?`${new Date(opened.start).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})} – ${new Date(opened.end).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})}`:''}</DialogDescription>{opened&&canEditCalendarUnavailability(admin,own,opened.practitioner??'')?<GoogleUnavailabilityEditor key={opened.id} event={opened} onSaved={()=>{setReload(n=>n+1);onSaved();}}/>:<p>Consultation uniquement : seule la praticienne concernée ou Admin peut modifier cette indisponibilité.</p>}</DialogContent></Dialog>
  </section>;
}