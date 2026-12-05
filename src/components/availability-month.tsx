import { useEffect, useState } from 'react';
import type { Window } from '@/lib/availability';
import { canEditCalendarUnavailability } from '@/lib/external-calendar-policy';
import { availabilityCalendarPeriod, availabilityOccurrenceDates } from '@/lib/availability-calendar';
import { getTeamCalendarEvents } from '@/lib/team-calendar.functions';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { GoogleUnavailabilityEditor } from './google-unavailability-editor';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { ExternalCalendarEvent } from '@/lib/patient-calendar';
import { formatDayDetailHeading, formatMonthHeading, monthGridDays, weekDaysList } from '@/lib/timetree-agenda';

type Member = { id:string; display_name:string; user_id:string|null };
type AvailabilityView = 'jour' | 'semaine' | 'mois';
const kinds:Record<string,string> = { cabinet:'Cabinet', domicile:'Tournée', flexible:'Cabinet + tournée', indisponible:'OFF' };
const time = (value:string) => new Date(value).toLocaleTimeString('fr-BE', { timeZone:'Europe/Brussels', hour:'2-digit', minute:'2-digit' });
const shift = (iso:string, view:AvailabilityView, direction:number) => {
  const day = new Date(`${iso}T12:00:00Z`);
  if (view === 'mois') { day.setUTCDate(1); day.setUTCMonth(day.getUTCMonth() + direction); }
  else day.setUTCDate(day.getUTCDate() + direction * (view === 'semaine' ? 7 : 1));
  return day.toISOString().slice(0,10);
};

export function AvailabilityMonth({ admin, userId, members, windows, view, onlyOff, canEdit, onEdit }: {
  admin:boolean; userId:string; members:Member[]; windows:Window[]; view:AvailabilityView; onlyOff:boolean;
  canEdit:typeof canEditCalendarUnavailability; onEdit:(window:Window)=>void;
}) {
  const [anchor, setAnchor] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone:'Europe/Brussels' }).format(new Date()));
  const [external, setExternal] = useState<ExternalCalendarEvent[]>([]);
  const [opened, setOpened] = useState<ExternalCalendarEvent | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const load = useServerFn(getTeamCalendarEvents);
  const monthCells = monthGridDays(anchor);
  const weekCells = weekDaysList(anchor).map(day => ({ iso:day.iso, dayNum:Number(day.iso.slice(8,10)), inMonth:true, isSunday:day.isSunday }));
  const cells = view === 'mois' ? monthCells : view === 'semaine' ? weekCells : [{ iso:anchor, dayNum:Number(anchor.slice(8,10)), inMonth:true, isSunday:new Date(`${anchor}T12:00:00Z`).getUTCDay() === 0 }];
  const from = cells[0]?.iso ?? anchor;
  const until = cells.at(-1)?.iso ?? anchor;
  useEffect(() => {
    let active = true;
    void load({ data:{ from, until, availabilityOnly:true } }).then(result => { if (active) setExternal(result.events); }).catch(() => { if (active) setExternal([]); });
    return () => { active = false; };
  }, [from, until, load, windows.length, reloadKey]);
  const own = members.find(member => member.user_id === userId)?.display_name;
  const heading = view === 'mois' ? formatMonthHeading(anchor) : view === 'semaine' ? `Semaine du ${weekCells[0]?.iso.split('-').reverse().join('/') ?? anchor}` : formatDayDetailHeading(anchor);

  return <section className="availability-month" aria-label={`Disponibilités · ${heading}`}>
    <div className="availability-month-heading"><Button variant="medicalOutline" size="icon" aria-label="Période précédente" onClick={() => setAnchor(value => shift(value, view, -1))}><ChevronLeft /></Button><h3>{heading}</h3><Button variant="medicalOutline" size="icon" aria-label="Période suivante" onClick={() => setAnchor(value => shift(value, view, 1))}><ChevronRight /></Button></div>
    {view === 'mois' && <div className="availability-month-weekdays">{['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(day => <span key={day}>{day}</span>)}</div>}
    <div className="availability-month-grid" data-view={view}>
      {cells.map(day => <div key={day.iso} className={`availability-month-day${day.inMonth ? '' : ' is-outside'}`} data-view={view}>
        <time dateTime={day.iso}>{view === 'mois' ? day.dayNum : formatDayDetailHeading(day.iso)}</time>
        {!onlyOff && windows.filter(window => window.kind !== 'indisponible').flatMap(window => availabilityOccurrenceDates(window, day.iso, day.iso).map(() => {
          const person = members.find(member => member.id === window.member_id);
          const canModify = canEdit(admin, own, person?.display_name);
          return <button type="button" key={`${window.id}-${day.iso}`} className="availability-month-event planning-person" data-kind={window.kind} disabled={!canModify} onClick={() => onEdit(window)}><span>{window.starts.slice(0,5)}–{window.ends.slice(0,5)}</span><strong>{person?.display_name}</strong><span>{kinds[window.kind] ?? window.kind}</span></button>;
        }))}
        {windows.filter(window => window.kind === 'indisponible').flatMap(window => availabilityOccurrenceDates(window, day.iso, day.iso).map(() => {
          const person = members.find(member => member.id === window.member_id);
          const canModify = canEdit(admin, own, person?.display_name);
          return <button type="button" key={`${window.id}-${day.iso}`} className="availability-month-event planning-person" data-kind="indisponible" disabled={!canModify} onClick={() => onEdit(window)}><span>{window.starts.slice(0,5)}–{window.ends.slice(0,5)}</span><strong>{person?.display_name}</strong><span>OFF{window.sectors.length ? ` · ${window.sectors.map(s => s.toUpperCase()).join(' ')}` : ''}</span></button>;
        }))}
        {external.filter(event => !event.localWindowId && event.unavailability && event.start.slice(0,10) <= day.iso && event.end.slice(0,10) > day.iso).map(event => {
          const canModify = canEdit(admin, own, event.practitioner ?? undefined);
          return <button type="button" key={`${event.id}-${day.iso}`} className="availability-month-event planning-person" data-kind="indisponible" disabled={!canModify || !event.googleEventId} onClick={() => setOpened(event)}><span>{event.allDay ? 'Journée' : `${time(event.start)}–${time(event.end)}`}</span><strong>{event.practitioner}</strong><span>OFF · Google</span></button>;
        })}
      </div>)}
    </div>
    <Dialog open={Boolean(opened)} onOpenChange={open => { if (!open) setOpened(null); }}><DialogContent className="patient-calendar-dialog"><DialogTitle>{opened?.title}</DialogTitle><DialogDescription>Indisponibilité enregistrée dans Google Agenda</DialogDescription>{opened?.googleEventId && <GoogleUnavailabilityEditor event={opened} onSaved={() => { setOpened(null); setReloadKey(value => value + 1); }} />}<Button variant="medicalOutline" onClick={() => setOpened(null)}>Fermer</Button></DialogContent></Dialog>
  </section>;
}
