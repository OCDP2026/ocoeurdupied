import { useEffect, useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { getTeamLocalitySlots } from '@/lib/team-appointments.functions';
import { upcomingDates } from '@/lib/booking-rules';
import { shortSectorLabel } from '@/lib/home-sectors';
import { citiesForPostalCode, localitiesForSearch } from '@/lib/postal-codes';
import { isPhoneOnlyPostalCode } from '@/lib/postal-zones';
import { Button } from './ui/button';
import { Input } from './ui/input';

export type LocalitySlotPick = {
  start: number;
  practitioner: 'peggy' | 'lucie' | 'sophie';
  location: 'cabinet' | 'domicile';
  postalCode: string;
  city: string;
};

const PRACTITIONER_LABEL: Record<'peggy' | 'lucie' | 'sophie', string> = {
  lucie: 'Lucie',
  peggy: 'Peggy',
  sophie: 'Sophie',
};

function zoneBadgeText(code: string): string {
  if (!/^[1-9]\d{3}$/.test(code)) return '';
  const zone = shortSectorLabel(code);
  if (zone) return `${code} - ${zone}`;
  if (isPhoneOnlyPostalCode(code)) return `${code} - Zone sur appel uniquement (0476 79 43 09)`;
  return `${code} - Hors zone domicile`;
}

export function TeamLocalityAvailability({
  practitioner,
  adminView,
  onChoose,
}: {
  practitioner: 'peggy' | 'lucie' | 'sophie' | undefined;
  adminView: boolean;
  onChoose: (pick: LocalitySlotPick) => void;
}) {
  const load = useServerFn(getTeamLocalitySlots);
  const [query, setQuery] = useState('');
  const [locality, setLocality] = useState<{ code: string; city: string } | null>(null);
  const [location, setLocation] = useState<'cabinet' | 'domicile'>('domicile');
  const [person, setPerson] = useState<'peggy' | 'lucie' | 'sophie' | undefined>(adminView ? undefined : practitioner);
  const [busy, setBusy] = useState(false);
  const [loadingPage, setLoadingPage] = useState(false);
  const [error, setError] = useState('');
  const [firstDate, setFirstDate] = useState<string | null>(null);
  const [fromMs, setFromMs] = useState<number>(Date.now());
  const [offset, setOffset] = useState(0);
  const [daySlots, setDaySlots] = useState<Record<string, { start: number; practitioner: 'peggy' | 'lucie' | 'sophie' }[]>>({});
  const target = adminView ? person : practitioner;

  const typedPostalCode = locality?.code ?? (/^[1-9]\d{3}$/.test(query.trim()) ? query.trim() : '');
  const zoneDisplay = zoneBadgeText(typedPostalCode);
  const openDates = useMemo(() => upcomingDates(fromMs, 42).filter((d) => d.weekday !== 0), [fromMs]);
  const shownDates = useMemo(() => openDates.slice(offset, offset + 6), [openDates, offset]);
  const shownKey = shownDates.map((d) => d.date).join(',');

  const runSearch = async (chosenLocality: { code: string; city: string } | null, chosenLocation = location, chosenTarget = target) => {
    const effective = chosenLocality ?? (/^[1-9]\d{3}$/.test(query.trim()) ? { code: query.trim(), city: citiesForPostalCode(query.trim())[0] ?? '' } : null);
    if (!effective || (!adminView && !chosenTarget)) return;
    if (!chosenLocality) setLocality(effective);
    setBusy(true);
    setError('');
    setFirstDate(null);
    setDaySlots({});
    const from = Date.now();
    setFromMs(from);
    try {
      const candidates = upcomingDates(from, 42).filter((d) => d.weekday !== 0);
      let foundDate: string | null = null;
      let initialSlots: Record<string, { start: number; practitioner: 'peggy' | 'lucie' | 'sophie' }[]> = {};
      let foundOffset = 0;
      for (let i = 0; i < candidates.length; i += 6) {
        const batch = candidates.slice(i, i + 6).map((d) => d.date);
        const r = await load({ data: { dates: batch, practitioner: chosenTarget ?? null, location: chosenLocation, postalCode: effective.code } });
        if (r.error) throw new Error(r.error);
        const match = batch.find((d) => (r.byDate[d] ?? []).some((c) => c.start >= from));
        if (match) {
          foundDate = match;
          foundOffset = i;
          initialSlots = Object.fromEntries(batch.map((d) => [d, (r.byDate[d] ?? []).filter((c) => c.start >= from)]));
          break;
        }
      }
      if (foundDate) {
        const matchIdx = Math.max(0, candidates.findIndex((d) => d.date === foundDate));
        setOffset(matchIdx);
        setDaySlots(initialSlots);
        setFirstDate(foundDate);
      } else {
        setError('Aucune disponibilité vérifiée sur les prochaines semaines pour ces critères.');
      }
    } catch {
      setError('Les agendas ne peuvent pas être vérifiés pour le moment. Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!firstDate || !locality || !shownKey) return;
    const dates = shownKey.split(',').filter(Boolean);
    if (dates.every((d) => d in daySlots)) return;
    let active = true;
    setLoadingPage(true);
    setError('');
    void load({ data: { dates, practitioner: target ?? null, location, postalCode: locality.code } })
      .then((r) => {
        if (!active) return;
        if (r.error) { setError(r.error); return; }
        setDaySlots((prev) => ({
          ...prev,
          ...Object.fromEntries(dates.map((d) => [d, (r.byDate[d] ?? []).filter((c) => c.start >= fromMs)])),
        }));
      })
      .catch(() => {
        if (active) setError('Les disponibilités ne peuvent pas être chargées pour le moment.');
      })
      .finally(() => {
        if (active) setLoadingPage(false);
      });
    return () => { active = false; };
  }, [firstDate, shownKey, locality, location, target, fromMs, load, daySlots]);

  return (
    <section className="grid min-w-0 gap-4" aria-label="Première disponibilité par code postal et par commune">
      <h2 className="text-xl font-bold leading-snug">Première disponibilité par code postal et par commune</h2>
      <fieldset disabled={busy} className="grid gap-3">
        <label className="grid gap-2 text-sm font-medium">
          Code postal ou commune du patient
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="min-w-[160px] flex-1"
              aria-label="Code postal ou commune du patient"
              placeholder="Ex. 1070, 1860 ou Anderlecht"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLocality(null);
                setFirstDate(null);
                setDaySlots({});
                setError('');
              }}
            />
            {zoneDisplay && <span className="locality-zone-badge">{zoneDisplay}</span>}
          </div>
        </label>

        {!locality && query.trim().length >= 2 && (
          <div className="flex flex-wrap gap-2">
            {localitiesForSearch(query).slice(0, 12).map((l) => {
              const z = shortSectorLabel(l.code);
              return (
                <Button
                  key={`${l.code}-${l.city}`}
                  type="button"
                  variant="medicalOutline"
                  className="h-auto whitespace-normal py-2 text-left text-xs"
                  onClick={() => {
                    setLocality(l);
                    setQuery(`${l.code} ${l.city}`);
                    void runSearch(l);
                  }}
                >
                  {l.code} · {l.city}{z ? ` — ${z}` : ''}
                </Button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap gap-2" aria-label="Lieu du soin">
          {(['domicile', 'cabinet'] as const).map((l) => (
            <Button
              key={l}
              type="button"
              variant={location === l ? 'medical' : 'medicalOutline'}
              aria-pressed={location === l}
              onClick={() => {
                setLocation(l);
                setFirstDate(null);
                setDaySlots({});
              }}
            >
              {l === 'domicile' ? 'À domicile' : 'Au cabinet (Meise)'}
            </Button>
          ))}
        </div>

        {adminView ? (
          <label className="grid gap-1 text-sm font-medium">
            Praticienne
            <select
              className="input"
              value={person ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                setPerson(v === 'peggy' || v === 'lucie' || v === 'sophie' ? v : undefined);
                setFirstDate(null);
                setDaySlots({});
              }}
            >
              <option value="">Toute l’équipe</option>
              <option value="lucie">Lucie</option>
              <option value="peggy">Peggy</option>
              <option value="sophie">Sophie</option>
            </select>
          </label>
        ) : (
          <p className="text-sm font-semibold">
            Disponibilités de {target ? PRACTITIONER_LABEL[target] : 'votre agenda'}
          </p>
        )}

        <Button
          type="button"
          variant="medical"
          disabled={(!locality && !/^[1-9]\d{3}$/.test(query.trim())) || (!adminView && !target)}
          onClick={() => void runSearch(locality)}
        >
          <Search />
          {busy ? 'Recherche en cours…' : 'Rechercher les premières disponibilités'}
        </Button>
      </fieldset>

      {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}

      {firstDate && locality && (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              Première date : {new Date(`${firstDate}T12:00:00Z`).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <div className="tt-legend" aria-label="Légende praticiennes">
              <span className="tt-legend-item" data-tone="lucie">Lucie</span>
              <span className="tt-legend-item" data-tone="peggy">Peggy</span>
              <span className="tt-legend-item" data-tone="sophie">Sophie</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="medicalOutline" size="sm" disabled={offset === 0 || loadingPage} onClick={() => setOffset((v) => Math.max(0, v - 6))}>
              <ChevronLeft className="size-4" />Jours précédents
            </Button>
            <Button type="button" variant="medicalOutline" size="sm" disabled={offset + 6 >= openDates.length || loadingPage} onClick={() => setOffset((v) => v + 6)}>
              Jours suivants<ChevronRight className="size-4" />
            </Button>
          </div>
          {loadingPage && <p role="status" className="text-sm text-muted-foreground">Chargement des créneaux…</p>}
          <div className="locality-days-grid">
            {shownDates.map((d) => {
              const list = daySlots[d.date] ?? [];
              return (
                <article key={d.date} className="locality-day-card">
                  <h3 className="locality-day-heading">
                    {new Date(`${d.date}T12:00:00Z`).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </h3>
                  {!loadingPage && list.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Aucun créneau libre.</p>
                  ) : (
                    <div className="locality-slots-wrap">
                      {list.map((slot) => (
                        <button
                          key={`${slot.start}-${slot.practitioner}`}
                          type="button"
                          className="slot-practitioner"
                          data-tone={slot.practitioner}
                          onClick={() =>
                            onChoose({
                              start: slot.start,
                              practitioner: slot.practitioner,
                              location,
                              postalCode: locality.code,
                              city: locality.city,
                            })
                          }
                        >
                          <span>{new Date(slot.start).toLocaleTimeString('fr-BE', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit' })}</span>
                          <small>{PRACTITIONER_LABEL[slot.practitioner]}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}