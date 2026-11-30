import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { GoogleUnavailabilityEditor } from './google-unavailability-editor';
import { TeamAppointmentEditor } from './team-appointment-editor';
import { ExternalAppointmentAssignment } from './external-appointment-assignment';
import { TeamPurgeBooking } from './team-purge-booking';
import { TeamAppointmentP3 } from './team-appointment-p3';
import { supabase } from '@/integrations/supabase/client';
import { savedFicheForEvent, type SavedFicheRef } from '@/lib/external-event-fiche';
import type { CalendarBooking, CalendarHistory, ExternalCalendarEvent } from '@/lib/patient-calendar';
import type { CalendarView } from '@/lib/booking-flow';
import {
  buildAgendaItems,
  DAY_SLOTS,
  formatDayDetailHeading,
  formatMonthHeading,
  monthGridDays,
  slotOccupant,
  weekDaysList,
  type AgendaItem,
} from '@/lib/timetree-agenda';

const WEEKDAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'] as const;
const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());

function SavedFicheButton({ event, onOpen, adminView }: { event: ExternalCalendarEvent; onOpen: (id: string) => void; adminView: boolean }) {
  const [fiche, setFiche] = useState<SavedFicheRef | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void supabase.from('team_patients').select('id,last_name,first_name,practitioner,record->source->>rdv').then(({ data }) => {
      if (active) setFiche(savedFicheForEvent(event, (data ?? []) as unknown as SavedFicheRef[], adminView));
    });
    return () => { active = false; };
  }, [event, adminView]);
  if (fiche === undefined) return <p role="status" className="text-sm">Recherche de la fiche patient…</p>;
  if (!fiche) return <p className="text-sm">Aucune fiche patient enregistrée pour ce rendez-vous. Utilisez « Créer patient » pour l’encoder.</p>;
  return <div className="grid gap-2"><p className="text-sm font-semibold">Praticienne de la fiche : {fiche.practitioner ?? 'Non renseignée'} · Agenda Google : {event.practitioner}</p><Button variant="medical" className="action-identity-edit" onClick={() => onOpen(fiche.id)}>Ouvrir et modifier la fiche · {fiche.last_name.toUpperCase()} {fiche.first_name}</Button></div>;
}

function shiftIso(iso: string, view: CalendarView, dir: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (view === 'mois') { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + dir); }
  else d.setUTCDate(d.getUTCDate() + dir * (view === 'semaine' ? 7 : 1));
  return d.toISOString().slice(0, 10);
}

export function TimeTreeAgenda({
  date,
  view,
  bookings,
  history,
  external,
  adminView,
  defaultPractitioner,
  externalFocusId,
  onChangeDate,
  onChangeView,
  onSaved,
  onOpenPatient,
  onOpenSavedPatient,
  onOpenAvailability,
  onOpenSearch,
}: {
  date: string;
  view: CalendarView;
  bookings: CalendarBooking[];
  history: CalendarHistory[];
  external: ExternalCalendarEvent[];
  adminView: boolean;
  defaultPractitioner?: 'Peggy' | 'Lucie' | 'Sophie' | undefined;
  externalFocusId?: string;
  onChangeDate: (iso: string) => void;
  onChangeView: (view: CalendarView) => void;
  onSaved: () => void;
  onOpenPatient: (id: string) => void;
  onOpenSavedPatient: (id: string) => void;
  onOpenAvailability: (id: string) => void;
  onOpenSearch: () => void;
}) {
  const [creating, setCreating] = useState<string | null>(null);
  const [selected, setSelected] = useState<AgendaItem | null>(null);
  const [showSlots, setShowSlots] = useState(true);
  const today = todayIso();

  const items = useMemo(() => buildAgendaItems(bookings, history, external), [bookings, history, external]);
  const byDay = useMemo(() => {
    const map = new Map<string, AgendaItem[]>();
    for (const item of items) {
      const list = map.get(item.day);
      if (list) list.push(item);
      else map.set(item.day, [item]);
    }
    return map;
  }, [items]);

  useEffect(() => {
    const back = () => { setCreating(null); setSelected(null); };
    window.addEventListener('ocdp-team-back', back);
    return () => window.removeEventListener('ocdp-team-back', back);
  }, []);

  useEffect(() => {
    if (!externalFocusId) return;
    const found = items.find((i) => i.external?.googleEventId === externalFocusId || i.external?.id === externalFocusId);
    if (found) setSelected(found);
  }, [externalFocusId, items]);

  const openItem = (item: AgendaItem) => {
    if (item.external?.localWindowId) {
      onOpenAvailability(item.external.localWindowId);
      return;
    }
    setSelected(item);
  };

  const openDayDetail = (iso: string) => {
    onChangeDate(iso);
    onChangeView('jour');
  };

  const dayItems = byDay.get(date) ?? [];
  const gridCells = useMemo(() => monthGridDays(date), [date]);
  const weekDays = useMemo(() => weekDaysList(date), [date]);

  const externalPractitioner = selected?.external?.practitioner?.toLowerCase();
  const canPurgeExternal =
    adminView &&
    Boolean(selected?.external?.googleEventId) &&
    (externalPractitioner === 'peggy' || externalPractitioner === 'lucie' || externalPractitioner === 'sophie');
  const selectedBooking = selected?.kind === 'booking' && selected.bookingId
    ? bookings.find((b) => b.id === selected.bookingId) ?? null
    : null;

  return (
    <section className="tt-agenda" aria-label="Agenda principal">
      {view !== 'jour' && (
        <div className="tt-toolbar">
          <div className="tt-toolbar-nav">
            <button type="button" className="tt-icon-btn" aria-label="Période précédente" onClick={() => onChangeDate(shiftIso(date, view, -1))}>
              <ChevronLeft className="size-4" />
            </button>
            <h3 className="tt-period-title">
              {view === 'mois' ? formatMonthHeading(date) : `Semaine du ${weekDays[0]?.label ?? date}`}
            </h3>
            <button type="button" className="tt-icon-btn" aria-label="Période suivante" onClick={() => onChangeDate(shiftIso(date, view, 1))}>
              <ChevronRight className="size-4" />
            </button>
          </div>
          <div className="tt-toolbar-controls">
            <button type="button" className="tt-chip" onClick={() => onChangeDate(today)}>Aujourd’hui</button>
            <div className="tt-view-pills" role="group" aria-label="Vue du calendrier">
              {(['mois', 'semaine', 'jour'] as const).map((v) => (
                <button key={v} type="button" className={`tt-chip${view === v ? ' is-active' : ''}`} aria-pressed={view === v} onClick={() => onChangeView(v)}>
                  {v === 'mois' ? 'Mois' : v === 'semaine' ? 'Semaine' : 'Jour'}
                </button>
              ))}
            </div>
            <button type="button" className="tt-fab-add" aria-label="Ajouter un rendez-vous" onClick={() => setCreating(`${date}T09:00`)}>
              <Plus className="size-4" />
            </button>
          </div>
        </div>
      )}

      {adminView && (
        <div className="tt-legend" aria-label="Couleurs des praticiennes">
          <span className="tt-legend-item" data-tone="sophie">Sophie</span>
          <span className="tt-legend-item" data-tone="peggy">Peggy</span>
          <span className="tt-legend-item" data-tone="lucie">Lucie</span>
          <span className="tt-legend-item" data-tone="grey">Modifié / annulé</span>
        </div>
      )}

      {view === 'mois' && (
        <div className="tt-month" role="grid" aria-label="Calendrier mensuel">
          <div className="tt-month-weekdays" role="row">
            {WEEKDAYS.map((w, idx) => (
              <div key={w} role="columnheader" className={`tt-weekday${idx === 6 ? ' is-sunday' : ''}`}>{w}</div>
            ))}
          </div>
          <div className="tt-month-grid">
            {gridCells.map((cell) => {
              const list = byDay.get(cell.iso) ?? [];
              const isToday = cell.iso === today;
              const isSelected = cell.iso === date;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={`tt-day-cell${cell.inMonth ? '' : ' is-outside'}${isSelected ? ' is-selected' : ''}`}
                  onClick={() => openDayDetail(cell.iso)}
                  aria-label={`${formatDayDetailHeading(cell.iso)} · ${list.length} élément(s)`}
                >
                  <span className={`tt-day-num${isToday ? ' is-today' : ''}${cell.isSunday ? ' is-sunday' : ''}`}>
                    {cell.dayNum}
                  </span>
                  <span className="tt-day-pills">
                    {list.slice(0, 4).map((item) => (
                      <span key={item.id} className="tt-pill" data-tone={item.tone}>
                        {!item.allDay && <span className="tt-pill-time">{item.startTime} </span>}
                        {item.title}
                      </span>
                    ))}
                    {list.length > 4 && <span className="tt-pill-more">+{list.length - 4}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === 'semaine' && (
        <div className="tt-week" aria-label="Vue semaine">
          {weekDays.map((wd) => {
            const list = byDay.get(wd.iso) ?? [];
            return (
              <div key={wd.iso} className={`tt-week-day${wd.iso === today ? ' is-today' : ''}`}>
                <button type="button" className="tt-week-head" onClick={() => openDayDetail(wd.iso)}>
                  <span className={wd.isSunday ? 'is-sunday' : ''}>{wd.label}</span>
                  <span className="tt-week-count">{list.length}</span>
                </button>
                <div className="tt-week-list">
                  {list.length === 0 ? (
                    <button type="button" className="tt-week-empty" onClick={() => setCreating(`${wd.iso}T09:00`)}>+ Ajouter</button>
                  ) : (
                    list.map((item) => (
                      <button key={item.id} type="button" className="tt-pill tt-pill-btn" data-tone={item.tone} onClick={() => openItem(item)}>
                        {item.allDay ? item.title : `${item.startTime} ${item.title}`}
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === 'jour' && (
        <div className="tt-day-detail" aria-label={`Détail du ${formatDayDetailHeading(date)}`}>
          <div className="tt-day-detail-head">
            <div className="flex items-center gap-1.5">
              <button type="button" className="tt-chip" onClick={() => onChangeView('mois')}>
                <ArrowLeft className="size-4" />Mois
              </button>
              <button type="button" className="tt-icon-btn" aria-label="Jour précédent" onClick={() => onChangeDate(shiftIso(date, 'jour', -1))}>
                <ChevronLeft className="size-4" />
              </button>
              <button type="button" className="tt-icon-btn" aria-label="Jour suivant" onClick={() => onChangeDate(shiftIso(date, 'jour', 1))}>
                <ChevronRight className="size-4" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" className="tt-icon-btn" aria-label="Rechercher un patient" onClick={onOpenSearch}>
                <Search className="size-4" />
              </button>
              <button type="button" className="tt-fab-add" aria-label="Ajouter un rendez-vous ce jour" onClick={() => setCreating(`${date}T09:00`)}>
                <Plus className="size-4" />
              </button>
            </div>
            <h3 className="tt-day-detail-title w-full">{formatDayDetailHeading(date)}</h3>
          </div>

          {dayItems.length === 0 ? (
            <p className="tt-empty-day">Aucun rendez-vous prévu ce jour. Touchez une plage horaire ci-dessous pour en encoder un.</p>
          ) : (
            <ul className="tt-day-rows">
              {dayItems.map((item) => (
                <li key={item.id}>
                  <button type="button" className="tt-day-row" onClick={() => openItem(item)}>
                    <span className="tt-row-times">
                      {item.allDay ? <span>Journée</span> : <><strong>{item.startTime}</strong><span>{item.endTime}</span></>}
                    </span>
                    <span className="tt-row-bar" data-tone={item.tone} aria-hidden="true" />
                    <span className="tt-row-body">
                      <strong className={`tt-row-title${item.archived ? ' is-grey' : ''}`}>{item.title}</strong>
                      <span className="tt-row-sub">{item.subtitle}</span>
                    </span>
                    <span className="tt-row-badge" data-tone={item.tone}>{item.badge}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="tt-slots-box">
            <div className="tt-slots-head">
              <span>Plages horaires · cliquer pour encoder, déplacer ou rechercher un patient</span>
              <button type="button" className="tt-chip" onClick={() => setShowSlots((s) => !s)}>
                {showSlots ? 'Masquer' : 'Afficher'}
              </button>
            </div>
            {showSlots && (
              <div className="tt-slots-grid">
                {DAY_SLOTS.map((slot) => {
                  const hit = slotOccupant(slot, dayItems);
                  return (
                    <button
                      key={slot}
                      type="button"
                      className={`tt-slot-btn${hit ? ' is-busy' : ''}`}
                      data-tone={hit?.tone}
                      onClick={() => (hit ? openItem(hit) : setCreating(`${date}T${slot}`))}
                    >
                      <span>{slot}</span>
                      {hit && <small>{hit.title.slice(0, 14)}</small>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="patient-calendar-dialog">
          <DialogTitle>{selected?.title ?? 'Rendez-vous'}</DialogTitle>
          <DialogDescription>
            {selected?.practitioner}
            {selected?.statusLabel ? ` · ${selected.statusLabel}` : ''}
          </DialogDescription>

          {selected?.kind === 'booking' && selected.bookingId && (
            selectedBooking ? (
              <TeamAppointmentP3
                key={selectedBooking.id}
                data={{
                  kind: 'booking',
                  bookingId: selectedBooking.id,
                  firstName: selectedBooking.first_name,
                  lastName: selectedBooking.last_name,
                  birthDate: selectedBooking.birth_date ?? null,
                  practitioner: selectedBooking.practitioner,
                  startsAt: selectedBooking.starts_at,
                  endsAt: selectedBooking.ends_at,
                  location: selectedBooking.location === 'domicile' ? 'domicile' : 'cabinet',
                  address: selectedBooking.address ?? null,
                  phone: selectedBooking.phone ?? null,
                  email: selectedBooking.email ?? null,
                  comment: selectedBooking.access_notes ?? null,
                  archived: selected.archived,
                }}
                adminView={adminView}
                agendaContext
                onOpenPatient={() => { onOpenPatient(selectedBooking.id); setSelected(null); }}
                onSaved={onSaved}
                onClose={() => setSelected(null)}
              />
            ) : (
              <>
                <Button variant="medical" onClick={() => { onOpenPatient(selected.bookingId!); setSelected(null); }}>
                  Dossier patient · informations, RDV, facturation, anamnèse
                </Button>
                <TeamAppointmentEditor
                  key={selected.bookingId}
                  bookingId={selected.bookingId}
                  readOnly={selected.archived}
                  onSaved={() => { setSelected(null); onSaved(); }}
                  adminView={adminView}
                />
              </>
            )
          )}

          {selected?.kind === 'history' && (
            <>
              <p className="text-sm text-muted-foreground">
                Ancien créneau conservé en gris après modification ou déplacement.{!adminView ? ' Seule la vue Admin peut le supprimer définitivement.' : ''}
              </p>
              {selected.bookingId && (
                <Button variant="medicalOutline" onClick={() => { onOpenPatient(selected.bookingId!); setSelected(null); }}>
                  Ouvrir le dossier patient
                </Button>
              )}
              {adminView && selected.historyId && (
                <TeamPurgeBooking
                  historyId={selected.historyId}
                  adminView={adminView}
                  onDone={() => { setSelected(null); onSaved(); }}
                />
              )}
            </>
          )}

          {selected?.kind === 'external' && selected.external && (
            <>
              {selected.external.unavailability && selected.external.googleEventId && (
                <GoogleUnavailabilityEditor
                  key={selected.external.id}
                  event={selected.external}
                  onSaved={() => { setSelected(null); onSaved(); }}
                />
              )}
              {selected.external.description && <p className="whitespace-pre-line text-sm">{selected.external.description}</p>}
              {selected.external.location && <p className="text-sm">{selected.external.location}</p>}
              {adminView&&!selected.external.bookingId&&!selected.external.unavailability&&<ExternalAppointmentAssignment key={selected.external.id} event={selected.external} onSaved={()=>{setSelected(null);onSaved();}}/>}
              {!selected.external.bookingId && !selected.external.unavailability && (
                <SavedFicheButton event={selected.external} adminView={adminView} onOpen={(id) => { onOpenSavedPatient(id); setSelected(null); }} />
              )}
              {selected.external.bookingId && (
                <Button variant="medical" onClick={() => { onOpenPatient(selected.external!.bookingId!); setSelected(null); }}>
                  Ouvrir fiche patient
                </Button>
              )}
              {canPurgeExternal && selected.external.googleEventId && (
                <TeamPurgeBooking
                  external={{
                    practitioner: externalPractitioner as 'peggy' | 'lucie' | 'sophie',
                    googleEventId: selected.external.googleEventId,
                    title: selected.external.title,
                    start: selected.external.start,
                    end: selected.external.end,
                    ...(selected.external.location ? { location: selected.external.location } : {}),
                  }}
                  adminView={adminView}
                  onDone={() => { setSelected(null); onSaved(); }}
                />
              )}
            </>
          )}

          <Button variant="medicalOutline" onClick={() => setSelected(null)}>Fermer</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={creating !== null} onOpenChange={(open) => { if (!open) setCreating(null); }}>
        <DialogContent className="patient-calendar-dialog">
          <DialogTitle>Ajouter un rendez-vous</DialogTitle>
          <DialogDescription>Encodez un rendez-vous, recherchez un patient connu ou créez une nouvelle fiche.</DialogDescription>
          {creating && (
            <TeamAppointmentEditor
              key={creating}
              initialStart={creating}
              initialPractitioner={defaultPractitioner}
              {...(!adminView && defaultPractitioner ? { onlyPractitioner: defaultPractitioner.toLowerCase() as 'peggy' | 'lucie' | 'sophie' } : {})}
              onSaved={() => { setCreating(null); onSaved(); }}
              adminView={adminView}
            />
          )}
          <Button variant="medicalOutline" onClick={() => setCreating(null)}>Fermer</Button>
        </DialogContent>
      </Dialog>
    </section>
  );
}