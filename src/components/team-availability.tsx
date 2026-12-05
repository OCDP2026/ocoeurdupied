import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { canEditCalendarUnavailability } from '@/lib/external-calendar-policy';
import type { Window } from '@/lib/availability';
import { homeSectors } from '@/lib/home-sectors';
import { syncSavedAvailability } from '@/lib/team-calendar.functions';
import { useServerFn } from '@tanstack/react-start';
import { AvailabilityMonth } from './availability-month';

const days = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
type Member = { id: string; user_id: string | null; display_name: string; is_public: boolean };
type AvailabilityView = 'jour' | 'semaine' | 'mois';

export function TeamAvailability({ admin, userId, selectedMember, initialWindowId, onInitialWindowOpened, title = admin ? 'Horaires Praticiennes' : 'Mes disponibilités', onSaved }: {
  admin: boolean; userId: string; selectedMember?: string | undefined; initialWindowId?: string | undefined; onInitialWindowOpened?: (() => void) | undefined; title?: string | undefined; onSaved?: (() => void) | undefined;
}) {
  const [members, setMembers] = useState<Member[]>([]);
  const [member, setMember] = useState(selectedMember ?? '');
  const [windows, setWindows] = useState<Window[]>([]);
  const [weekday, setWeekday] = useState('1');
  const [periodMode, setPeriodMode] = useState<'weekly' | 'exception'>('weekly');
  const [date, setDate] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [cabinet, setCabinet] = useState(false);
  const [domicile, setDomicile] = useState(true);
  const [offEditor, setOffEditor] = useState(false);
  const [sectors, setSectors] = useState<string[]>([]);
  const [editing, setEditing] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<AvailabilityView>('mois');
  const [onlyOff, setOnlyOff] = useState(false);
  const syncAvailability = useServerFn(syncSavedAvailability);

  const load = useCallback(async () => {
    const { data: m } = await supabase.from('team_members').select('id,user_id,display_name,is_public').eq('active', true).order('display_name');
    const all = (m ?? []) as Member[];
    setMembers(all);
    if (!selectedMember) {
      const own = all.find(x => x.user_id === userId);
      if (own && !admin) setMember(own.id);
    }
    const { data: w } = await supabase.from('availability_windows').select('*').eq('active', true);
    setWindows((w ?? []) as Window[]);
  }, [admin, userId, selectedMember]);
  useEffect(() => { void load(); }, [load]);

  const open = useCallback((w: Window) => {
    setEditing(w.id); setMember(w.member_id);
    const exception = Boolean(w.exception_date);
    setPeriodMode(exception ? 'exception' : 'weekly');
    setWeekday(w.weekday === null ? '1' : String(w.weekday)); setDate(w.exception_date ?? '');
    setStart(w.starts.slice(0, 5)); setEnd(w.ends.slice(0, 5));
    setOffEditor(w.kind === 'indisponible');
    setCabinet(w.kind === 'cabinet' || w.kind === 'flexible');
    setDomicile(w.kind === 'domicile' || w.kind === 'flexible');
    setSectors(w.sectors ?? []); setMessage(''); setError('');
  }, []);

  useEffect(() => {
    if (!initialWindowId || !windows.length) return;
    const w = windows.find(item => item.id === initialWindowId);
    if (w) open(w);
    onInitialWindowOpened?.();
  }, [initialWindowId, windows, open, onInitialWindowOpened]);
  useEffect(() => {
    if (!editing) return;
    const box = document.getElementById('availability-editor');
    box?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [editing]);

  const shownMembers = admin ? members : members.filter(m => m.id === selectedMember || m.user_id === userId);
  const visible = windows.filter(w => admin || w.member_id === member || shownMembers.some(m => m.id === w.member_id));
  const canEdit = canEditCalendarUnavailability(admin, members.find(m => m.user_id === userId)?.display_name, members.find(m => m.id === member)?.display_name);
  const needsSectors = offEditor || domicile;

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    if (!canEdit) { setError('Vous ne pouvez modifier que vos propres plages.'); return; }
    if (!offEditor && !cabinet && !domicile) { setError('Choisissez Cabinet, Tournée à domicile ou les deux.'); return; }
    if (periodMode === 'exception' && !date) { setError('Choisissez la date exceptionnelle.'); return; }
    if (!start || !end || end <= start) { setError('La fin doit être après le début.'); return; }
    const kind = offEditor ? 'indisponible' : cabinet && domicile ? 'flexible' : domicile ? 'domicile' : 'cabinet';
    const values = {
      member_id: member,
      weekday: periodMode === 'weekly' ? Number(weekday) : null,
      exception_date: periodMode === 'exception' ? date : null,
      starts: start, ends: end, kind,
      sectors: needsSectors ? sectors : [],
    };
    setSaving(true);
    const result = editing
      ? await supabase.from('availability_windows').update(values).eq('id', editing).select('id').single()
      : await supabase.from('availability_windows').insert(values).select('id').single();
    if (result.error || !result.data) { setError(result.error?.message || 'Plage non enregistrée.'); setSaving(false); return; }
    const savedId = result.data.id;
    setMessage('Enregistré. Mise à jour de l’agenda…'); setSaving(false);
    await load(); onSaved?.();
    try { await syncAvailability({ data: { id: savedId } }); }
    catch { setMessage('Plage enregistrée. La copie Google Agenda sera réessayée à la prochaine ouverture.'); }
    if (offEditor && !editing) { setMessage('Indisponibilité enregistrée et agenda actualisé.'); setOnlyOff(true); }
    else setMessage(editing ? 'Heures modifiées et agenda actualisé.' : 'Plage ajoutée et agenda actualisé.');
    setEditing(''); setStart(''); setEnd(''); setOffEditor(false);
  }

  return <section className="team-availability grid gap-4">
    <h2 className="text-xl font-semibold">{title}</h2>
    <div className="availability-view-controls" aria-label="Affichage des disponibilités">
      <div role="group" aria-label="Période affichée">
        {(['jour', 'semaine', 'mois'] as const).map(item => <Button key={item} type="button" size="sm" variant={view === item ? 'medical' : 'medicalOutline'} aria-pressed={view === item} onClick={() => setView(item)}>{item === 'jour' ? 'Jour' : item === 'semaine' ? 'Semaine' : 'Mois'}</Button>)}
      </div>
      <Button type="button" size="sm" variant={onlyOff ? 'medical' : 'medicalOutline'} aria-pressed={onlyOff} onClick={() => setOnlyOff(value => !value)}>OFF uniquement</Button>
    </div>
    <div className="availability-kind-legend" aria-label="Couleurs des disponibilités"><span data-kind="cabinet">Cabinet</span><span data-kind="domicile">Tournée à domicile</span><span data-kind="indisponible">OFF / Indisponible</span></div>
    {admin ? <details className="availability-team-filter"><summary>Choisir les praticiennes à modifier</summary><div className="availability-member-controls"><Button variant={!member ? 'medical' : 'medicalOutline'} onClick={() => { setMember(''); setEditing(''); }}>Toute l’équipe</Button>{members.map(m => <Button key={m.id} className="planning-person" data-person={m.display_name.toLowerCase()} aria-pressed={member === m.id} onClick={() => { setMember(m.id); setEditing(''); }}>{m.display_name}</Button>)}</div></details> : <div className="availability-member-controls">{shownMembers.map(m => <Button key={m.id} className="planning-person" data-person={m.display_name.toLowerCase()} aria-pressed={member === m.id} onClick={() => { setMember(m.id); setEditing(''); }}>{m.display_name}</Button>)}</div>}
    <div className="flex flex-wrap gap-2">
      <Button variant="medicalOutline" disabled={!member || !canEdit} onClick={() => { setEditing(''); setOffEditor(false); setCabinet(false); setDomicile(true); setStart(''); setEnd(''); setMessage(''); }}>+ Ajouter une plage</Button>
      <Button variant="medicalOutline" disabled={!member || !canEdit} onClick={() => { setEditing(''); setOffEditor(true); setPeriodMode('exception'); setCabinet(false); setDomicile(false); setStart('00:00'); setEnd('23:59'); setMessage(''); }}>+ Nouvelle indisponibilité</Button>
    </div>
    {<form id="availability-editor" className="availability-editor grid gap-3" onSubmit={submit}>
      <h3 className="font-semibold">{editing ? 'Modifier la plage' : offEditor ? 'Nouvelle indisponibilité' : 'Ajouter une plage'}{member ? ` · ${members.find(m => m.id === member)?.display_name ?? ''}` : ''}</h3>
      <div className="availability-period-picker">
        <div className="availability-segmented" role="group" aria-label="Jour habituel ou date exceptionnelle">
          <Button type="button" size="sm" variant={periodMode === 'weekly' ? 'medical' : 'medicalOutline'} aria-pressed={periodMode === 'weekly'} onClick={() => { setPeriodMode('weekly'); setDate(''); }}>Jour habituel · chaque semaine</Button>
          <Button type="button" size="sm" variant={periodMode === 'exception' ? 'medical' : 'medicalOutline'} aria-pressed={periodMode === 'exception'} onClick={() => setPeriodMode('exception')}>Date exceptionnelle</Button>
        </div>
        {periodMode === 'weekly' ? <Label htmlFor="availability-weekday"><span className="sr-only">Jour de la semaine</span><select id="availability-weekday" value={weekday} onChange={e => setWeekday(e.target.value)}>{days.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Label> : <Label htmlFor="availability-date"><span className="sr-only">Date exceptionnelle</span><input id="availability-date" className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></Label>}
      </div>
      <div className="availability-mode-row">
        <div className="availability-segmented" role="group" aria-label="Créneau ou indisponibilité"><Button type="button" size="sm" variant={!offEditor ? 'medical' : 'medicalOutline'} aria-pressed={!offEditor} onClick={() => { setOffEditor(false); setDomicile(true); }}>Créneau</Button><Button type="button" size="sm" variant={offEditor ? 'medical' : 'medicalOutline'} aria-pressed={offEditor} onClick={() => setOffEditor(true)}>OFF / Indisponible</Button></div>
        {!offEditor && <fieldset className="availability-places"><legend className="sr-only">Lieux proposés</legend><label><input type="checkbox" checked={cabinet} onChange={e => setCabinet(e.target.checked)} /><span>Cabinet</span></label><label><input type="checkbox" checked={domicile} onChange={e => setDomicile(e.target.checked)} /><span>Tournée à domicile</span></label></fieldset>}
      </div>
      <div className="availability-time-row">
        <Button type="button" variant="medicalOutline" onClick={() => { setStart('08:30'); setEnd('13:00'); }}>Matin</Button>
        <Button type="button" variant="medicalOutline" onClick={() => { setStart('13:00'); setEnd('18:00'); }}>Après-midi</Button>
        <Button type="button" variant="medicalOutline" onClick={() => { setStart('00:00'); setEnd('23:59'); setOffEditor(true); }}>Journée OFF</Button>
        <Label htmlFor="availability-start">Début<input id="availability-start" className="input" type="time" value={start} onChange={e => setStart(e.target.value)} /></Label>
        <Label htmlFor="availability-end">Fin<input id="availability-end" className="input" type="time" value={end} onChange={e => setEnd(e.target.value)} /></Label>
      </div>
      {needsSectors && <details className="availability-sector-fold"><summary>Zones concernées <span>{sectors.length ? sectors.map(s => s.toUpperCase()).join(' · ') : 'toutes'}</span></summary><fieldset className="availability-sectors"><legend className="sr-only">Zones de tournée</legend>{homeSectors.map(s => <label key={s.slug} title={s.name}><input type="checkbox" checked={sectors.includes(s.slug)} onChange={e => setSectors(v => e.target.checked ? [...v, s.slug] : v.filter(x => x !== s.slug))} /><span>{s.name}</span></label>)}</fieldset></details>}
      <Button variant="medical" className="w-fit" disabled={saving || !canEdit}>{saving ? 'Enregistrement…' : editing ? 'Enregistrer les modifications' : 'Enregistrer la plage'}</Button>
    </form>}
    {error && <p role="alert">{error}</p>}{message && <p role="status" className="availability-confirmation">{message}</p>}
    <AvailabilityMonth admin={admin} userId={userId} members={members} windows={visible} view={view} onlyOff={onlyOff} canEdit={canEditCalendarUnavailability} onEdit={open} />
    <details className="availability-history"><summary>Voir les plages enregistrées sous forme de liste</summary><div className="grid gap-2 py-2">{visible.filter(w => !onlyOff || w.kind === 'indisponible').map(w => <div key={w.id} className="planning-window" data-kind={w.kind}><button type="button" disabled={!canEditCalendarUnavailability(admin, members.find(m => m.user_id === userId)?.display_name, members.find(m => m.id === w.member_id)?.display_name)} onClick={() => open(w)}><strong>{members.find(m => m.id === w.member_id)?.display_name}</strong> · {w.exception_date ?? days[w.weekday ?? 0]} · {w.starts.slice(0, 5)}–{w.ends.slice(0, 5)} · {w.kind === 'cabinet' ? 'Cabinet' : w.kind === 'domicile' ? 'Tournée à domicile' : w.kind === 'flexible' ? 'Cabinet + tournée' : 'OFF'}</button></div>)}</div></details>
  </section>;
}
