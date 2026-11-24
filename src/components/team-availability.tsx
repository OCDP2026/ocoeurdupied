import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { syncSavedAvailability } from '@/lib/team-calendar.functions';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { homeSectors } from '@/lib/home-sectors';
import { upcomingDates, brusselsToUtc } from '@/lib/booking-rules';
import type { Window } from '@/lib/availability';
import { Pencil, X, CalendarOff } from 'lucide-react';
const days = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
const kinds: Record<string,string> = { cabinet:'Cabinet', domicile:'Tournée à domicile', flexible:'Flexible', indisponible:'Jour off / indisponible' };
type Member = { id: string; user_id: string | null; display_name: string; is_public: boolean };
export function TeamAvailability({ admin, userId, selectedMember, initialWindowId, onInitialWindowOpened, title = 'Mes disponibilités' }: { admin: boolean; userId: string; selectedMember?: string | undefined; initialWindowId?: string | undefined; onInitialWindowOpened?: (() => void) | undefined; title?: string }) {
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
  const visibleMembers = members.filter(m => admin || (selectedMember ? m.id === selectedMember : m.user_id === userId));
  const displayedIds = admin ? selected : visibleMembers.map(m => m.id);
  function resetForm() { setEditing(null); setStart(''); setEnd(''); setDate(''); setSectors([]); }
  function editWindow(w: Window) {
    setEditing(w.id); setMember(w.member_id); setWeekday(String(w.weekday ?? 1)); setDate(w.exception_date ?? '');
    setStart(w.starts.slice(0,5)); setEnd(w.ends.slice(0,5)); setKind(w.kind); setSectors(w.sectors); setMessage(''); setOffEditor(w.kind === 'indisponible' && Boolean(w.exception_date));
    document.getElementById('availability-editor')?.scrollIntoView({ block: 'center' });
  }
  const [occupation,setOccupation] = useState<{id:string;starts_at:string;ends_at:string;practitioner:string}[]>([]);
  const refresh = async () => { const { data,error } = await supabase.from('availability_windows').select('*').order('starts'); if (error) setMessage('Les plages ne peuvent pas être chargées.'); else setWindows(data ?? []); };
  useEffect(() => { void (async () => {
    const { data } = await supabase.from('team_members').select('id,user_id,display_name,is_public').eq('active',true); setMembers(data ?? []); const first=selectedMember ?? (data ?? []).find(m => m.user_id === userId)?.id ?? (admin ? data?.[0]?.id ?? '' : ''); setMember(first); setSelected(first ? [first] : []); await refresh();
    if (admin) { const { data: rows } = await supabase.from('bookings').select('id,starts_at,ends_at,practitioner').eq('location','cabinet').neq('status','cancelled').gte('starts_at',new Date().toISOString()).order('starts_at').limit(100); setOccupation(rows ?? []); }
  })(); }, [userId,admin,selectedMember]);
  useEffect(()=>{if(selectedMember){setMember(selectedMember);setSelected([selectedMember]);resetForm();}},[selectedMember]);
  // L'identifiant à ouvrir est consommé une seule fois : sans cela, chaque rechargement de `windows`
  // (après une sauvegarde) ou chaque retour sur l'onglet rouvrait l'éditeur et effaçait le message.
  useEffect(()=>{
    if(!initialWindowId)return;
    const w=windows.find(w=>w.active&&w.id===initialWindowId);
    if(w){editWindow(w);setSelected([w.member_id]);onInitialWindowOpened?.();}
  },[initialWindowId,windows]);
  const toggleMember = (id: string) => setSelected(s => s.includes(id) ? (s.length > 1 ? s.filter(x => x !== id) : s) : [...s, id]);
  const shown = windows.filter(w => w.active && displayedIds.includes(w.member_id));
  const memberName = (id: string) => members.find(m => m.id === id)?.display_name ?? '';
  const today = upcomingDates(Date.now(),1)[0]?.date ?? '';
  const week = upcomingDates(brusselsToUtc(today,12*60),7);
  const practitionerColor = (name: string) => ['peggy','lucie','sophie'].includes(name.toLowerCase()) ? name.toLowerCase() : 'other';
  return <section className="team-availability grid gap-5"><div className="grid gap-3 sm:flex sm:justify-between sm:items-center"><h2 className="text-2xl font-semibold">{title}</h2><Button variant="medical" onClick={()=>{resetForm();setKind("indisponible");setDate(today);setOffEditor(true);requestAnimationFrame(()=>document.getElementById("availability-editor")?.scrollIntoView({block:"start"}));}}><CalendarOff />Nouvelle indisponibilité</Button></div><div className="flex flex-wrap gap-3" role="group" aria-label="Praticiennes affichées (plusieurs choix possibles)">{visibleMembers.map(m=><Button key={m.id} variant="ghost" aria-pressed={selected.includes(m.id)} className="planning-person" data-person={practitionerColor(m.display_name)} onClick={()=>{toggleMember(m.id);setMessage('');}}>{m.display_name}</Button>)}</div><Label htmlFor="availability-member">Planning modifié (ajout ou changement d’une plage)</Label><select id="availability-member" disabled={Boolean(editing)} className="rounded-md border border-input bg-background p-3" value={member} onChange={e => { setMember(e.target.value); resetForm(); setMessage(''); }}>{visibleMembers.map(m => <option key={m.id} value={m.id}>{m.display_name}{!m.is_public ? ' · non public' : ''}</option>)}</select><div className="grid gap-3">{week.map(d => {
    const list = shown.filter(w => w.exception_date===d.date || (w.exception_date===null && w.weekday===d.weekday));
    return <div key={d.date} className="grid gap-2 border-b border-border pb-3"><h3 className="font-semibold">{days[d.weekday]} {new Date(`${d.date}T12:00:00`).toLocaleDateString('fr-BE')}</h3>{!list.length && <p className="text-muted-foreground">Aucune plage autorisée</p>}{list.map(w => <div key={w.id} className="planning-window flex items-center gap-2" data-kind={w.kind}><p className="min-w-0 flex-1">{selected.length>1&&<span className="planning-person" data-person={practitionerColor(memberName(w.member_id))}>{memberName(w.member_id)}</span>} {w.starts.slice(0,5)}–{w.ends.slice(0,5)} · {kinds[w.kind]}{w.sectors.length ? ` · ${w.sectors.map(s => homeSectors.find(h=>h.slug===s)?.name ?? s).join(', ')}` : ''}</p><Button variant="ghost" size="icon" disabled={saving} title="Modifier les heures" aria-label={`Modifier ${days[d.weekday]} ${w.starts.slice(0,5)}–${w.ends.slice(0,5)}`} onClick={()=>editWindow(w)}><Pencil className="size-4" /></Button></div>)}</div>;
  })}</div><form id="availability-editor" className="grid gap-3" onSubmit={async e => {
    e.preventDefault(); if (saving || !member) return;
    if (!start || !end || end <= start) { setMessage('L’heure de fin doit être après l’heure de début.'); return; }
    setSaving(true); setMessage('');
    try {
      const values = { member_id: member, weekday: date ? null : Number(weekday), exception_date: date || null, starts: start, ends: end, kind, sectors: kind==='domicile'||kind==='flexible'||kind==='indisponible' ? sectors : [] };
      const { data:saved, error } = editing ? await supabase.from('availability_windows').update(values).eq('id',editing).eq('member_id',member).eq('active',true).select('id').single() : await supabase.from('availability_windows').insert(values).select('id').single();
      if (error) setMessage(error.message.includes('rendez-vous') ? 'Déplacez les rendez-vous concernés avant de modifier cette plage.' : 'La plage n’a pas été enregistrée. Vérifiez les heures et votre accès.');
      else { let syncError=false; let synced=false; if(saved)try{synced=(await syncWindow({data:{id:saved.id}})).synced;}catch{syncError=true;} setOffEditor(false); setMessage(syncError ? 'Plage conservée dans l’application, mais non transmise à Google. Cliquez sur « Renvoyer vers Google » pour réessayer.' : !synced ? 'Plage enregistrée dans l’application ; les zones limitées restent gérées ici.' : editing ? 'Heures modifiées et agenda actualisé.' : 'Plage enregistrée et agenda actualisé.'); resetForm(); await refresh(); }
    } catch { setMessage('La plage n’a pas été enregistrée. Réessayez.'); } finally { setSaving(false); }
  }}>
    <h3 className="font-semibold">{editing ? 'Modifier la plage' : offEditor ? 'Nouvelle indisponibilité' : 'Ajouter une plage'}</h3><fieldset disabled={saving} className="grid min-w-0 gap-3">{(!offEditor || (editing && !date)) && <><Label htmlFor="availability-day">Jour habituel · chaque semaine, sans date de fin</Label><select id="availability-day" className="rounded-md border border-input bg-background p-3" value={weekday} onChange={e=>setWeekday(e.target.value)}>{days.map((d,i)=><option key={d} value={i}>{d}</option>)}</select></>}<Label htmlFor="availability-exception">{offEditor ? "Date de l’indisponibilité" : "Date exceptionnelle (facultative)"}</Label><Input id="availability-exception" type="date" required={offEditor && !(editing && !date)} value={date} onChange={e=>setDate(e.target.value)} /><div className="flex flex-wrap gap-2" aria-label="Demi-journée"><Button type="button" variant="medicalOutline" onClick={()=>{setStart('08:30');setEnd('13:00');}}>Matin</Button><Button type="button" variant="medicalOutline" onClick={()=>{setStart('13:00');setEnd('18:00');}}>Après-midi</Button><Button type="button" variant="medicalOutline" onClick={()=>{setStart('00:00');setEnd('23:59');setKind('indisponible');}}>Journée off</Button></div><div className="grid grid-cols-2 gap-3"><div className="grid min-w-0 gap-2"><Label htmlFor="availability-start">Heure de début</Label><Input id="availability-start" required type="time" step={60} value={start} onChange={e=>setStart(e.target.value)} /></div><div className="grid min-w-0 gap-2"><Label htmlFor="availability-end">Heure de fin</Label><Input id="availability-end" required type="time" step={60} value={end} onChange={e=>setEnd(e.target.value)} /></div></div><Label htmlFor="availability-kind">Type de plage (off possible le matin ou l’après-midi)</Label><select id="availability-kind" className="rounded-md border border-input bg-background p-3" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(kinds).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select>{(kind==='domicile'||kind==='flexible'||kind==='indisponible') && <fieldset className="grid gap-2"><legend>{kind === "indisponible" ? "Zones concernées (aucune cochée : tous les lieux)" : "Secteurs de tournée (aucun coché : tous)"}</legend>{homeSectors.map((s)=><label key={s.slug} className="flex items-center gap-3"><input type="checkbox" checked={sectors.includes(s.slug)} onChange={e=>setSectors(e.target.checked ? [...sectors,s.slug] : sectors.filter(x=>x!==s.slug))} />{s.name}</label>)}</fieldset>}</fieldset><div className="flex flex-wrap gap-2"><Button variant="medical" type="submit" disabled={!member || saving}>{saving ? 'Enregistrement…' : editing ? 'Enregistrer les modifications' : offEditor ? 'Enregistrer l’indisponibilité' : 'Enregistrer la plage'}</Button>{editing && <Button variant="medicalOutline" disabled={saving} onClick={resetForm}><X className="size-4" />Annuler</Button>}</div></form>
    <h3 className="text-xl font-semibold">Historique des indisponibilités</h3>{!shown.some(w=>w.kind==='indisponible')&&<p>Aucune indisponibilité enregistrée.</p>}<ul className="grid gap-3">{shown.filter(w=>w.kind==='indisponible').sort((a,b)=>(b.exception_date??'').localeCompare(a.exception_date??'')).map(w=><li key={w.id} className="planning-window flex flex-wrap items-center gap-3" data-kind={w.kind}><span className="flex-1">{selected.length>1&&<span className="planning-person" data-person={practitionerColor(memberName(w.member_id))}>{memberName(w.member_id)}</span>} {w.exception_date ?? days[w.weekday ?? 0]} · {w.starts.slice(0,5)}–{w.ends.slice(0,5)} · {kinds[w.kind]}{w.sectors.length ? ` · ${w.sectors.map(s => homeSectors.find(h=>h.slug===s)?.name ?? s).join(', ')}` : ' · Tous les lieux'}</span><Button variant="ghost" size="icon" disabled={saving} title="Modifier la plage" aria-label={`Modifier la plage ${w.exception_date ?? days[w.weekday ?? 0]} ${w.starts.slice(0,5)}`} onClick={()=>editWindow(w)}><Pencil className="size-4" /></Button><Button variant="medicalOutline" disabled={saving} onClick={async()=>{setSaving(true);try{const result=await syncWindow({data:{id:w.id}});setMessage(result.synced?'Agenda Google actualisé.':'Plage conservée dans l’application ; les zones limitées restent gérées ici.');}catch{setMessage('Plage conservée, mais Google ne peut pas être actualisé. Réessayez.');}finally{setSaving(false);}}}>Renvoyer vers Google</Button><Button variant="medicalOutline" disabled={saving} onClick={async ()=>{ const { error }=await supabase.from('availability_windows').update({active:false}).eq('id',w.id); setMessage(error ? 'Retrait refusé : vérifiez les rendez-vous associés.' : 'Plage retirée.'); if(!error) { try{await syncWindow({data:{id:w.id}});}catch{setMessage('Plage retirée de l’application, mais retrait Google à réessayer.');} if(editing===w.id) resetForm(); await refresh(); } }}>Retirer cette plage</Button></li>)}</ul>
    {windows.some(w=>!w.active&&w.kind==='indisponible'&&displayedIds.includes(w.member_id))&&<details><summary>Indisponibilités retirées</summary><ul className="grid gap-3">{windows.filter(w=>!w.active&&w.kind==='indisponible'&&displayedIds.includes(w.member_id)).map(w=><li key={w.id} className="flex flex-wrap items-center gap-3"><span>{memberName(w.member_id)} · {w.exception_date??days[w.weekday??0]} · {w.starts.slice(0,5)}–{w.ends.slice(0,5)} · Retirée</span><Button variant="medicalOutline" disabled={saving} onClick={async()=>{setSaving(true);try{await syncWindow({data:{id:w.id}});setMessage('Retrait confirmé dans Google.');}catch{setMessage('Le retrait Google n’a pas pu être confirmé. Réessayez.');}finally{setSaving(false);}}}>Confirmer le retrait dans Google</Button></li>)}</ul></details>}
    {admin && <p className="font-semibold">Cabinet de Meise · un fauteuil unique partagé</p>}
    {admin && <section className="grid gap-3"><h3 className="font-semibold">Occupation du cabinet</h3>{week.map(d => { const rows = occupation.filter(b => new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date(b.starts_at)) === d.date); return <div key={d.date} className="border-b border-border pb-3"><h4 className="font-semibold">{days[d.weekday]}</h4>{!rows.length && <p className="text-muted-foreground">Aucun rendez-vous</p>}{rows.map(b => <p key={b.id}>{new Date(b.starts_at).toLocaleTimeString('fr-BE',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit'})}–{new Date(b.ends_at).toLocaleTimeString('fr-BE',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit'})} · {b.practitioner}</p>)}</div>; })}</section>}
    {message && <p role="status" className="border-t border-border pt-3">{message}</p>}
  </section>;
}