import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { getSlots } from '@/lib/booking.functions';
import { teamDateRange } from '@/lib/team-date-range';
import { Button } from './ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type Slot = { start: number; practitioner: 'peggy' | 'lucie' | 'sophie' };
export function TeamSlotBrowser({ from, initialDate, practitioner, location, postalCode, onChoose }: { from: number; initialDate: string; practitioner: 'peggy' | 'lucie' | 'sophie' | undefined; location: 'cabinet' | 'domicile'; postalCode: string; onChoose: (slot: Slot) => void }) {
  const dates = teamDateRange(from);
  const first = Math.max(0, dates.findIndex(d => d.date === initialDate));
  const [offset, setOffset] = useState(Math.floor(first / 6) * 6);
  useEffect(() => {
    const idx = Math.max(0, dates.findIndex(d => d.date === initialDate));
    setOffset(Math.floor(idx / 6) * 6);
  }, [initialDate, from]);
  const [slots, setSlots] = useState<Record<string, Slot[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useServerFn(getSlots);
  const shown = dates.slice(offset, offset + 6);
  const key = shown.map(d => d.date).join(',');
  useEffect(() => {
    let active = true; setBusy(true); setError(''); setSlots({});
    void Promise.all(key.split(',').filter(Boolean).map(async date => {
      const r = await load({ data: { date, practitioner: practitioner ?? null, location, postalCode } });
      if (r.error) throw new Error(r.error);
      return [date, r.choices.filter(c => c.start >= from)] as const;
    })).then(rows => { if (active) setSlots(Object.fromEntries(rows)); }).catch(() => { if (active) setError('Les disponibilités ne peuvent pas être vérifiées. Réessayez.'); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [key, practitioner, location, postalCode, from, load]);
  return <section className="grid min-w-0 gap-3" aria-label="Disponibilités sur une année"><div className="flex flex-wrap items-center gap-2"><Button type="button" variant="medicalOutline" size="icon" aria-label="Dates précédentes" disabled={offset === 0 || busy} onClick={() => setOffset(v => Math.max(0, v - 6))}><ChevronLeft /></Button><label className="grid gap-1 text-sm">Aller à une date<input className="input" type="date" min={dates[0]?.date} max={dates.at(-1)?.date} value={shown[0]?.date ?? ''} onChange={e => { const i = dates.findIndex(d => d.date >= e.target.value); if (i >= 0) setOffset(Math.floor(i / 6) * 6); }} /></label><Button type="button" variant="medicalOutline" size="icon" aria-label="Dates suivantes" disabled={offset + 6 >= dates.length || busy} onClick={() => setOffset(v => v + 6)}><ChevronRight /></Button></div>{busy && <p role="status">Recherche des heures disponibles…</p>}{error && <p role="alert">{error}</p>}<div className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto pb-3" aria-label="Dates et heures disponibles">{shown.map(d => <section key={d.date} className="grid w-44 shrink-0 snap-start content-start gap-2 border-l border-border pl-3"><h4 className="font-semibold">{new Date(`${d.date}T12:00:00Z`).toLocaleDateString('fr-BE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</h4>{!busy && !error && !(slots[d.date]?.length) && <p className="text-sm text-muted-foreground">Aucun créneau disponible</p>}{slots[d.date]?.map(c => <button key={`${c.start}-${c.practitioner}`} type="button" className="slot-practitioner" data-tone={c.practitioner} onClick={() => onChoose(c)}><span>{new Date(c.start).toLocaleTimeString('fr-BE', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit' })}</span>{!practitioner && <small>{c.practitioner[0]?.toUpperCase()}{c.practitioner.slice(1)}</small>}</button>)}</section>)}</div></section>;
}