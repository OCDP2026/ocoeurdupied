import {useEffect,useState} from 'react';
import {useServerFn} from '@tanstack/react-start';
import {Link} from '@tanstack/react-router';
import {getAgendaAlerts} from '@/lib/agenda-alerts.functions';
import {Button} from './ui/button';
export function TeamAgendaAlerts(){
  const load=useServerFn(getAgendaAlerts);const [rows,setRows]=useState<Awaited<ReturnType<typeof getAgendaAlerts>>>([]);const [error,setError]=useState('');
  useEffect(()=>{let active=true;const refresh=()=>void load().then(r=>{if(active)setRows(r);}).catch(()=>{if(active)setError('Actualisation des alertes indisponible.');});refresh();const timer=setInterval(refresh,60000);return()=>{active=false;clearInterval(timer);};},[load]);
  return <details className="border-t border-border pt-4"><summary className="font-semibold">Changements de l’agenda</summary>{error&&<p role="alert">{error}</p>}<ol className="grid gap-3 py-3">{rows.map(r=><li key={r.id} className="border-b border-border pb-3"><p>{new Date(r.created_at).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})} · {r.actor_name} · {r.action}</p><p>Raison : {r.change_reason||'Non renseignée pour cet ancien changement'}</p>{r.old_start&&<p>Rendez-vous : {new Date(r.old_start).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})}{r.new_start&&r.old_start!==r.new_start?` → ${new Date(r.new_start).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})}`:''}</p>}<Button variant="medicalOutline" asChild><Link to="/anamnese/$bookingId" params={{bookingId:r.booking_id}}>Dossier patient</Link></Button></li>)}</ol></details>;
}