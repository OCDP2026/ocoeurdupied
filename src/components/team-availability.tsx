import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { syncSavedAvailability } from '@/lib/team-calendar.functions';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { homeSectors } from '@/lib/home-sectors';
import { upcomingDates } from '@/lib/booking-rules';
import { canEditCalendarUnavailability } from '@/lib/external-calendar-policy';
import type { Window } from '@/lib/availability';
import { Pencil, X, CalendarOff } from 'lucide-react';
import { AvailabilityMonth } from './availability-month';
const days = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
const kinds: Record<string,string> = { cabinet:'Cabinet', domicile:'Tournée à domicile', flexible:'Flexible', indisponible:'Jour off / indisponible' };
type Member = { id: string; user_id: string | null; display_name: string; is_public: boolean };
export function TeamAvailability({ admin, userId, selectedMember, initialWindowId, onInitialWindowOpened, onSaved, title = 'Mes disponibilités' }: { admin: boolean; userId: string; selectedMember?: string | undefined; initialWindowId?: string | undefined; onInitialWindowOpened?: (() => void) | undefined; onSaved?: (() => void) | undefined; title?: string }) {
  const syncWindow=useServerFn(syncSavedAvailability);
  const [members,setMembers] = useState<Member[]>([]);
  const [member,setMember] = useState('');
  const [selected,setSelected] = useState<string[]>([]);
  const [windows,setWindows] = useState<Window[]>([]);
  const [weekday,setWeekday] = useState('1');
  const [date,setDate] = useState('');
  const [start,setStart] = useState('');
  const [end,setEnd] = useState('');
  const [kind,setKind] = useState('domicile');
  const [sectors,setSectors] = useState<string[]>([]);
  const [message,setMessage] = useState('');
  const [editing,setEditing] = useState<string | null>(null);
  const [saving,setSaving] = useState(false);
  const [offEditor,setOffEditor] = useState(false);
  const [revision,setRevision] = useState(0);
  const own=members.find(m=>selectedMember?m.id===selectedMember:m.user_id===userId)?.display_name;
  const memberName=(id:string)=>members.find(m=>m.id===id)?.display_name??'';
  const canEdit=(id:string)=>canEditCalendarUnavailability(admin,own,memberName(id));
  const today=upcomingDates(Date.now(),1)[0]?.date??'';
  function resetForm() { setEditing(null); setStart(''); setEnd(''); setDate(''); setSectors([]); setOffEditor(false); }
  function editWindow(w: Window) {
    if(!canEdit(w.member_id)){setMessage('Consultation uniquement : vous pouvez modifier vos propres horaires.');return;}
    setEditing(w.id); setMember(w.member_id); setWeekday(String(w.weekday ?? 1)); setDate(w.exception_date ?? '');
    setStart(w.starts.slice(0,5)); setEnd(w.ends.slice(0,5)); setKind(w.kind); setSectors(w.sectors); setMessage(''); setOffEditor(w.kind === 'indisponible' && Boolean(w.exception_date));
    document.getElementById('availability-editor')?.scrollIntoView({ block: 'start' });
  }
  const refresh = async () => { const { data,error } = await supabase.from('availability_windows').select('*').order('starts'); if (error) setMessage('Les plages ne peuvent pas être chargées.'); else {setWindows(data ?? []);setRevision(n=>n+1);} };
  useEffect(() => { let active=true;void (async () => {
    const { data } = await supabase.from('team_members').select('id,user_id,display_name,is_public').eq('active',true);
    if(!active)return;
    const roster=(data??[]).filter(m=>m.display_name.toLowerCase()!=='agenda du cabinet');
    setMembers(roster);const first=selectedMember ?? roster.find(m => m.user_id === userId)?.id ?? (admin ? roster[0]?.id ?? '' : '');
    resetForm();setMember(first);setSelected(admin?roster.map(m=>m.id):first?[first]:[]);await refresh();
  })(); return()=>{active=false;};},[userId,admin,selectedMember]);
  useEffect(()=>{
    if(!initialWindowId)return;
    const w=windows.find(w=>w.active&&w.id===initialWindowId);
    if(w&&members.length){editWindow(w);setSelected([w.member_id]);onInitialWindowOpened?.();}
  },[initialWindowId,windows,members]);
  const shown=windows.filter(w=>w.active&&selected.includes(w.member_id));
  async function sync(id:string) {const result=await syncWindow({data:{id}});return result.synced;}
  async function remove(w:Window) {
    if(saving||!canEdit(w.member_id))return;setSaving(true);setMessage('');
    try{const {error}=await supabase.from('availability_windows').update({active:false}).eq('id',w.id).eq('member_id',w.member_id).select('id').single();
      if(error){setMessage('Retrait refusé : vérifiez les rendez-vous associés.');return;}
      try{await sync(w.id);setMessage('Plage retirée et agenda actualisé.');}catch{setMessage('Plage retirée de l’application, mais retrait Google à réessayer.');}
      if(editing===w.id)resetForm();await refresh();onSaved?.();
    }catch{setMessage('La plage ne peut pas être retirée. Réessayez.');}finally{setSaving(false);}
  }
  return <section className="team-availability grid gap-4">
    <h2 className="text-2xl font-semibold">{title}</h2>
    <details className="availability-team-filter" open={admin}><summary>Consulter les horaires de l’équipe</summary><div className="availability-member-controls" role="group" aria-label="Praticiennes affichées">{members.map(m=><Button key={m.id} variant="ghost" aria-pressed={selected.includes(m.id)} className="planning-person" data-person={m.display_name.toLowerCase()} onClick={()=>{
      setSelected(s=>s.includes(m.id)?s.length>1?s.filter(x=>x!==m.id):s:[...s,m.id]);
      if(canEdit(m.id)&&!editing)setMember(m.id);setMessage('');
    }}>{m.display_name}</Button>)}{admin&&<Button variant="medicalOutline" aria-pressed={selected.length===members.length} onClick={()=>setSelected(members.map(m=>m.id))}>Toute l’équipe</Button>}
    </div></details>
    {members.length>0&&canEdit(member)&&<form id="availability-editor" className="availability-editor grid gap-3" onSubmit={async e=>{
      e.preventDefault();if(saving||!member||!canEdit(member))return;
      if(!start||!end||end<=start){setMessage('L’heure de fin doit être après l’heure de début.');return;}
      setSaving(true);setMessage('');
      try{
        const values={member_id:member,weekday:date?null:Number(weekday),exception_date:date||null,starts:start,ends:end,kind,sectors:['domicile','flexible','indisponible'].includes(kind)?sectors:[]};
        const {data:saved,error}=editing?await supabase.from('availability_windows').update(values).eq('id',editing).eq('member_id',member).eq('active',true).select('id').single():await supabase.from('availability_windows').insert(values).select('id').single();
        if(error||!saved){setMessage(error?.message.includes('rendez-vous')?'Déplacez les rendez-vous concernés avant de modifier cette plage.':'La plage n’a pas été enregistrée. Vérifiez les heures et votre accès.');return;}
        let syncError=false,synced=false;try{synced=await sync(saved.id);}catch{syncError=true;}
        setMessage(syncError?'Plage conservée dans l’application, mais non transmise à Google. Cliquez sur « Renvoyer vers Google » pour réessayer.':!synced?'Plage enregistrée dans l’application ; les zones limitées restent gérées ici.':editing?'Heures modifiées et agenda actualisé.':'Plage enregistrée et agenda actualisé.');
        resetForm();await refresh();onSaved?.();
      }catch{setMessage('La plage n’a pas été enregistrée. Réessayez.');}finally{setSaving(false);}
    }}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{editing?'Modifier la plage':offEditor?'Nouvelle indisponibilité':'Ajouter une plage'} · {memberName(member)}</h3><Button variant="ghost" className="planning-person" data-person={memberName(member).toLowerCase()} type="button" onClick={()=>{resetForm();setKind('indisponible');setDate(today);setOffEditor(true);}}><CalendarOff/>Nouvelle indisponibilité</Button></div>
      <fieldset disabled={saving} className="grid min-w-0 gap-3">
        <div className="availability-date-row">{(!offEditor||(editing&&!date))&&<label className="grid gap-1" htmlFor="availability-day">Jour habituel · chaque semaine<select id="availability-day" value={weekday} onChange={e=>setWeekday(e.target.value)}>{days.map((d,i)=><option key={d} value={i}>{d}</option>)}</select></label>}
        <label className="grid gap-1" htmlFor="availability-exception">{offEditor?'Date de l’indisponibilité':'Date exceptionnelle (facultative)'}<Input id="availability-exception" type="date" required={offEditor&&!(editing&&!date)} value={date} onChange={e=>setDate(e.target.value)}/></label></div>
        <div className="availability-time-row"><Button type="button" variant="medicalOutline" onClick={()=>{setStart('08:30');setEnd('13:00');}}>Matin</Button><Button type="button" variant="medicalOutline" onClick={()=>{setStart('13:00');setEnd('18:00');}}>Après-midi</Button><Button type="button" variant="medicalOutline" onClick={()=>{setStart('00:00');setEnd('23:59');setKind('indisponible');}}>Journée off</Button><label htmlFor="availability-start">Début<Input id="availability-start" required type="time" step={60} value={start} onChange={e=>setStart(e.target.value)}/></label><label htmlFor="availability-end">Fin<Input id="availability-end" required type="time" step={60} value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
        <Label htmlFor="availability-kind">Type de plage</Label><select id="availability-kind" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(kinds).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select>
        {['domicile','flexible','indisponible'].includes(kind)&&<fieldset className="availability-sectors"><legend>{kind==='indisponible'?'Zones concernées (aucune cochée : tous les lieux)':'Secteurs de tournée (aucun coché : tous)'}</legend>{homeSectors.map(s=><label key={s.slug} title={s.name}><input type="checkbox" aria-label={s.name} checked={sectors.includes(s.slug)} onChange={e=>setSectors(e.target.checked?[...sectors,s.slug]:sectors.filter(x=>x!==s.slug))}/><span>{s.name.split(' (')[0]}</span></label>)}</fieldset>}
      </fieldset>
      <div className="flex flex-wrap gap-2"><Button variant="medical" type="submit" disabled={saving}>{saving?'Enregistrement…':editing?'Enregistrer les modifications':offEditor?'Enregistrer l’indisponibilité':'Enregistrer la plage'}</Button>{editing&&<Button variant="medicalOutline" type="button" disabled={saving} onClick={resetForm}><X className="size-4"/>Annuler</Button>}</div>
    </form>}
    {message&&<p role="status" className="availability-confirmation">{message}</p>}
    <AvailabilityMonth windows={windows} members={members} selected={selected} admin={admin} userId={userId} selectedMember={selectedMember} onEdit={editWindow} revision={revision} onSaved={()=>{void refresh();onSaved?.();}}/>
    <details className="availability-history"><summary>Plages enregistrées & historique des indisponibilités</summary><ul className="grid gap-2 pt-3">{shown.sort((a,b)=>(b.exception_date??'').localeCompare(a.exception_date??'')).map(w=><li key={w.id} className="planning-window flex flex-wrap items-center gap-2" data-person={memberName(w.member_id).toLowerCase()}><span className="min-w-0 flex-1">{memberName(w.member_id)} · {w.exception_date??days[w.weekday??0]} · {w.starts.slice(0,5)}–{w.ends.slice(0,5)} · {kinds[w.kind]}</span>{canEdit(w.member_id)&&<><Button variant="ghost" size="icon" disabled={saving} aria-label={`Modifier la plage ${w.exception_date??days[w.weekday??0]} ${w.starts.slice(0,5)}`} onClick={()=>editWindow(w)}><Pencil className="size-4"/></Button>{w.kind==='indisponible'&&<Button variant="medicalOutline" disabled={saving} onClick={async()=>{setSaving(true);try{await sync(w.id);setMessage('Agenda Google actualisé.');}catch{setMessage('Plage conservée, mais Google ne peut pas être actualisé. Réessayez.');}finally{setSaving(false);}}}>Renvoyer vers Google</Button>}<Button variant="medicalOutline" disabled={saving} onClick={()=>void remove(w)}>Retirer cette plage</Button></>}</li>)}</ul></details>
    {windows.some(w=>!w.active&&w.kind==='indisponible'&&selected.includes(w.member_id))&&<details><summary>Indisponibilités retirées</summary><ul className="grid gap-2">{windows.filter(w=>!w.active&&w.kind==='indisponible'&&selected.includes(w.member_id)).map(w=><li key={w.id}><span>{memberName(w.member_id)} · {w.exception_date??days[w.weekday??0]} · Retirée</span>{canEdit(w.member_id)&&<Button variant="medicalOutline" disabled={saving} onClick={async()=>{setSaving(true);try{await sync(w.id);setMessage('Retrait confirmé dans Google.');}catch{setMessage('Le retrait Google n’a pas pu être confirmé. Réessayez.');}finally{setSaving(false);}}}>Confirmer le retrait dans Google</Button>}</li>)}</ul></details>}
  </section>;
}
