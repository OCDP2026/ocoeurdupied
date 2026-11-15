import { useEffect, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import luxonPlugin from '@fullcalendar/luxon3';
import frLocale from '@fullcalendar/core/locales/fr';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { TeamAppointmentEditor } from './team-appointment-editor';
import { patientCalendarEvents, type CalendarBooking, type CalendarHistory } from '@/lib/patient-calendar';
import type { CalendarView } from '@/lib/booking-flow';

const views = { jour: 'timeGridDay', semaine: 'timeGridWeek', mois: 'dayGridMonth' };
export default function PatientCalendar({ date, view, bookings, history, onSaved, focusId }: {
  date: string; view: CalendarView; bookings: CalendarBooking[]; history: CalendarHistory[]; onSaved: () => void; focusId?: string;
}) {
  const calendar = useRef<FullCalendar>(null);
  const [selected, setSelected] = useState<{ id: string; title: string; practitioner: string; archived: boolean; statusLabel: string } | null>(null);
  useEffect(() => {
    const api = calendar.current?.getApi();
    api?.changeView(views[view], date);
  }, [date, view]);
  useEffect(() => {
    if (!focusId) return;
    const booking = bookings.find(b => b.id === focusId);
    if (booking) setSelected({
      id: booking.id, title: `${booking.first_name} ${booking.last_name}`, practitioner: booking.practitioner,
      archived: booking.status === 'cancelled', statusLabel: booking.status === 'cancelled' ? 'Annulé' : '',
    });
  }, [focusId, bookings]);
  return <div className="patient-calendar" aria-label="Calendrier des rendez-vous patients">
    <FullCalendar ref={calendar} plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, luxonPlugin]}
      locale={frLocale} timeZone="Europe/Brussels" initialView={views[view]} initialDate={date}
      headerToolbar={false} firstDay={1} allDaySlot={false} weekends nowIndicator
      height={view === 'mois' ? 'auto' : 620} slotMinTime="06:00:00" slotMaxTime="23:00:00" scrollTime="08:00:00"
      slotDuration="00:30:00" slotLabelInterval="01:00:00" expandRows showNonCurrentDates={false}
      eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }} displayEventEnd
      dayHeaderFormat={view === 'jour' ? { weekday: 'long', day: 'numeric', month: 'long' } : view === 'mois' ? { weekday: 'short' } : { weekday: 'short', day: 'numeric' }}
      events={patientCalendarEvents(bookings, history)} eventDisplay="block" editable={false} slotEventOverlap={false}
      eventContent={info => <div className="patient-event-content"><span className="patient-event-time">{info.timeText}</span><strong>{info.event.title}</strong><span>{info.event.extendedProps['practitioner']}{info.event.extendedProps['statusLabel'] ? ` · ${info.event.extendedProps['statusLabel']}` : ''}</span></div>}
      eventDidMount={info => { info.el.setAttribute('title', `${info.timeText} · ${info.event.title} · ${info.event.extendedProps['practitioner']}`); info.el.setAttribute('tabindex', '0'); info.el.setAttribute('role', 'button'); info.el.onkeydown = e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); info.el.click(); } }; info.el.setAttribute('aria-label', `${info.timeText} · ${info.event.title} · ${info.event.extendedProps['practitioner']}`); }}
      eventClick={info => setSelected({ id: String(info.event.extendedProps['bookingId']), title: info.event.title, practitioner: String(info.event.extendedProps['practitioner']), archived: Boolean(info.event.extendedProps['archived']), statusLabel: String(info.event.extendedProps['statusLabel']) })}
    />
    <Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelected(null); }}>
      <DialogContent className="patient-calendar-dialog">
        <DialogTitle>{selected?.title ?? 'Rendez-vous'}</DialogTitle>
        <DialogDescription>{selected?.practitioner}{selected?.archived ? ` · ${selected.statusLabel} · créneau libéré` : ''}</DialogDescription>
        {selected && <TeamAppointmentEditor key={selected.id} bookingId={selected.id} readOnly={selected.archived} onSaved={onSaved} />}
        <Button variant="medicalOutline" onClick={() => setSelected(null)}>Fermer</Button>
      </DialogContent>
    </Dialog>
  </div>;
}