import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

type Row = { id: string; starts_at: string; practitioner: string; first_name: string; last_name: string; status: string; location: string; rescheduled_at: string | null; created_at: string };
const fmt = (v: string) => new Date(v).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels', dateStyle: 'short', timeStyle: 'short' });

export function TeamForcedList() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'avenir' | 'passes' | 'tous'>('avenir');
  useEffect(() => {
    void supabase.from('bookings').select('id,starts_at,practitioner,first_name,last_name,status,location,rescheduled_at,created_at').eq('admin_override', true).is('purged_at', null).order('starts_at')
      .then(({ data, error }) => { if (error) setError('La liste ne peut pas être chargée. Vérifiez votre session.'); else setRows((data ?? []) as Row[]); });
  }, []);
  const now = Date.now();
  const shown = (rows ?? []).filter(r => filter === 'tous' || (filter === 'avenir' ? Date.parse(r.starts_at) >= now : Date.parse(r.starts_at) < now));
  const upcoming = (rows ?? []).filter(r => r.status !== 'cancelled' && Date.parse(r.starts_at) >= now);
  const last = upcoming.at(-1);
  return <section className="grid gap-4" aria-label="Rendez-vous encodés en forçage">
    <h3 className="text-xl font-semibold">Rendez-vous forcés & transition</h3>
    <p className="text-sm text-muted-foreground">Rendez-vous encodés par l’administration hors zones ou hors horaires. {rows && <>Encore <strong>{upcoming.length}</strong> à venir{last && <> — dernier le <strong>{fmt(last.starts_at)}</strong> (fin de transition prévue)</>}.</>}</p>
    <div className="flex flex-wrap gap-2">{([['avenir', 'À venir'], ['passes', 'Passés'], ['tous', 'Tous']] as const).map(([id, label]) => <Button key={id} variant={filter === id ? 'medical' : 'medicalOutline'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</Button>)}</div>
    {error && <p role="alert">{error}</p>}
    {!rows && !error && <p role="status">Chargement…</p>}
    {rows && !shown.length && <p>Aucun rendez-vous forcé dans cette liste.</p>}
    <ul className="grid gap-2">{shown.map(r => <li key={r.id} className={`grid gap-1 rounded-md border border-border p-3 text-sm ${r.status === 'cancelled' ? 'opacity-50' : ''}`}>
      <span><strong>{fmt(r.starts_at)}</strong> · {r.practitioner} · {r.location === 'cabinet' ? 'Cabinet' : 'Domicile'}</span>
      <span>{r.last_name.toUpperCase()} {r.first_name}</span>
      <span className="text-muted-foreground">{r.status === 'cancelled' ? 'Annulé' : r.rescheduled_at ? `Reporté le ${fmt(r.rescheduled_at)}` : 'Confirmé'} · encodé le {fmt(r.created_at)}</span>
    </li>)}</ul>
  </section>;
}
