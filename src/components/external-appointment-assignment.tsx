import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { Button } from './ui/button';
import { PractitionerField } from './practitioner-field';
import { Field } from './anamnesis/form';
import { reassignExternalAppointment,getExternalAssignmentHistory } from '@/lib/calendar-assignment.functions';
import type { ExternalCalendarEvent } from '@/lib/patient-calendar';

export function ExternalAppointmentAssignment({event,onSaved}:{event:ExternalCalendarEvent;onSaved:()=>void}) {
  const source=event.practitioner?.toLowerCase();
  const [target,setTarget]=useState(event.practitioner??'');
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const save=useServerFn(reassignExternalAppointment),load=useServerFn(getExternalAssignmentHistory);
  const history=useQuery({queryKey:['external-assignment-history',event.googleEventId],queryFn:()=>load({data:{eventId:event.googleEventId??''}})});
  if(!event.googleEventId||event.allDay||event.unavailability||(source!=='peggy'&&source!=='lucie'&&source!=='sophie'))return null;
  return <section className="grid gap-3 border-t border-border pt-3" aria-label="Réattribution du rendez-vous Admin">
    <PractitionerField label="Praticienne du rendez-vous (Admin)" value={target} editable onChange={setTarget}/>
    <Field label="Raison de la réattribution"><textarea className="input" rows={2} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></Field>
    <Button variant="medical" className="action-save-appointment" disabled={busy||target.toLowerCase()===source||!reason.trim()} onClick={async()=>{const next=target.toLowerCase();if(next!=='peggy'&&next!=='lucie'&&next!=='sophie')return;setBusy(true);setError('');try{const r=await save({data:{eventId:event.googleEventId??'',source,target:next,expectedStart:event.start,expectedEnd:event.end,reason}});if(!r.colorUpdated)setError('Rendez-vous réattribué ; la couleur Google reste à actualiser.');else onSaved();void history.refetch();}catch(e){setError(e instanceof Error?e.message:'Réattribution impossible.');}finally{setBusy(false);}}}>Enregistrer la nouvelle praticienne</Button>
    {error&&<p role="alert" className="text-destructive">{error}</p>}
    {!!history.data?.length&&<div className="grid gap-2"><h4 className="font-semibold">Historique des attributions</h4>{history.data.map(h=><p key={h.id} className="text-sm">{new Date(h.at).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})} · {h.source} → {h.target} · {h.actor}<br/>{h.reason}</p>)}</div>}
  </section>;
}