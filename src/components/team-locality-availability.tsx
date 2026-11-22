import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { CalendarDays, Search } from 'lucide-react';
import { getSlots } from '@/lib/booking.functions';
import { upcomingDates } from '@/lib/booking-rules';
import { firstAvailable } from '@/lib/next-availability';
import { localitiesForSearch } from '@/lib/postal-codes';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { TeamSlotBrowser } from './team-slot-browser';

export function TeamLocalityAvailability({ practitioner, adminView, onChoose }: { practitioner: 'peggy' | 'lucie' | 'sophie' | undefined; adminView: boolean; onChoose: (start: number) => void }) {
  const load = useServerFn(getSlots);
  const [query, setQuery] = useState('');
  const [locality, setLocality] = useState<{ code: string; city: string } | null>(null);
  const [location, setLocation] = useState<'cabinet' | 'domicile'>('domicile');
  const [person, setPerson] = useState<'peggy' | 'lucie' | 'sophie' | undefined>(practitioner);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ from: number; date: string } | null>(null);
  const target = adminView ? person : practitioner;
  const search = async () => {
    if (!locality || (!adminView && !target)) return;
    setBusy(true); setError(''); setResult(null);
    const from = Date.now();
    try {
      const found = await firstAvailable(upcomingDates(from, 90).map(d => d.date), from, async date => {
        const r = await load({ data: { date, practitioner: target ?? null, location, postalCode: locality.code } });
        if (r.error) throw new Error(r.error);
        return r.choices;
      });
      if (found) setResult({ from, date: found.date });
      else setError('Aucune disponibilité vérifiée dans les 90 prochains jours pour ces critères.');
    } catch { setError('Les agendas ne peuvent pas être vérifiés pour le moment. Réessayez.'); }
    finally { setBusy(false); }
  };
  return <section className="grid min-w-0 gap-4" aria-label="Premières disponibilités par localité"><h3 className="text-xl font-semibold">Premières disponibilités par code postal ou commune</h3>
    <fieldset disabled={busy} className="grid gap-3">
      <label className="grid gap-2">Code postal ou commune du patient<Input aria-label="Code postal ou commune du patient" placeholder="Ex. 1860 ou Meise" value={query} onChange={e => { setQuery(e.target.value); setLocality(null); setResult(null); setError(''); }} /></label>
      {!locality && <div className="flex flex-wrap gap-2">{localitiesForSearch(query).map(l => <Button key={`${l.code}-${l.city}`} variant="medicalOutline" onClick={() => { setLocality(l); setQuery(`${l.code} ${l.city}`); }}>{l.code} · {l.city}</Button>)}</div>}
      <div className="flex flex-wrap gap-2" aria-label="Lieu du soin">{(['domicile', 'cabinet'] as const).map(l => <Button key={l} variant={location === l ? 'medical' : 'medicalOutline'} aria-pressed={location === l} onClick={() => { setLocation(l); setResult(null); }}>{l === 'domicile' ? 'À domicile' : 'Au cabinet (Meise)'}</Button>)}</div>
      {adminView && <label className="grid gap-2">Praticienne<select className="input" value={person ?? ''} onChange={e => { const value = e.target.value; setPerson(value === 'peggy' || value === 'lucie' || value === 'sophie' ? value : undefined); setResult(null); }}><option value="">Toute l’équipe</option><option value="peggy">Peggy</option><option value="lucie">Lucie</option><option value="sophie">Sophie</option></select></label>}
      {!adminView && <p className="font-semibold">Disponibilités de {target === 'peggy' ? 'Peggy' : target === 'lucie' ? 'Lucie' : 'Sophie'}</p>}
      <Button variant="medical" disabled={!locality || (!adminView && !target)} onClick={() => void search()}><Search />{busy ? 'Recherche en cours…' : 'Rechercher les premières disponibilités'}</Button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    {result && <><p className="font-semibold">Première date disponible : {new Date(`${result.date}T12:00:00Z`).toLocaleDateString('fr-BE')}</p><TeamSlotBrowser key={`${result.date}-${target}-${location}-${locality?.code}`} from={result.from} initialDate={result.date} practitioner={target} location={location} postalCode={locality?.code ?? ''} onChoose={slot => onChoose(slot.start)} /><Button variant="medicalOutline" onClick={() => onChoose(new Date(`${result.date}T12:00:00Z`).getTime())}><CalendarDays />Voir cette date dans l’agenda</Button></>}
  </section>;
}