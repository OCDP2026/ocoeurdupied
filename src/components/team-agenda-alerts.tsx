import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {Link} from '@tanstack/react-router';
import {getAgendaAlerts} from '@/lib/agenda-alerts.functions';
export function TeamAgendaAlerts({practitioner}:{practitioner?:string|undefined}){
  const load=useServerFn(getAgendaAlerts);
  const [open,setOpen]=useState(false);
  const {data:rows=[],isLoading,error}=useQuery({
    queryKey:['agenda-alerts'],
    queryFn:()=>load(),
    enabled:open,
    staleTime:60_000,
  });
  return <details className="team-agenda-alerts" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Changements de l’agenda</summary>{open&&<>{isLoading&&<p className="text-sm text-muted-foreground">Chargement des changements…</p>}{error&&<p role="alert">Actualisation des alertes indisponible.</p>}<ol>{rows.filter(r=>!practitioner||r.patient.practitioner.toLowerCase()===practitioner.toLowerCase()).map(r=><li key={r.id}><Link to="/anamnese/$bookingId" params={{bookingId:r.booking_id}}>{r.patient.last_name} {r.patient.first_name} · {new Date(`${r.patient.birth_date}T12:00:00`).toLocaleDateString('fr-BE')}</Link><p>{r.actor_name} · {r.action} · {new Date(r.created_at).toLocaleString('fr-BE',{timeZone:'Europe/Brussels',dateStyle:'short',timeStyle:'short'})}</p>{r.change_reason&&<p className="text-muted-foreground">{r.change_reason}</p>}</li>)}</ol></>}</details>;
}
