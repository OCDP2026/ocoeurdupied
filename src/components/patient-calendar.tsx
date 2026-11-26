import { useEffect, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import luxonPlugin from '@fullcalendar/luxon3';
import frLocale from '@fullcalendar/core/locales/fr';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { GoogleUnavailabilityEditor } from './google-unavailability-editor';
import { TeamAppointmentEditor } from './team-appointment-editor';
import { ExternalAppointmentAssignment } from './external-appointment-assignment';
import { supabase } from '@/integrations/supabase/client';
import { savedFicheForEvent, type SavedFicheRef } from '@/lib/external-event-fiche';
import { agendaTitle } from '@/lib/appointment-title';
import { patientCalendarEvents, externalCalendarEvents, withoutLiveCalendarDuplicates, type CalendarBooking, type CalendarHistory, type ExternalCalendarEvent } from '@/lib/patient-calendar';
import type { CalendarView } from '@/lib/booking-flow';

const views = { jour: 'timeGridDay', semaine: 'timeGridWeek', mois: 'dayGridMonth' };
function SavedFicheButton({ event, onOpen, adminView }: { event: ExternalCalendarEvent; onOpen: (id: string) => void; adminView:boolean }) {
  const [fiche, setFiche] = useState<SavedFicheRef | null | undefined>(undefined);
  useEffect(() => { let active = true; void supabase.from('team_patients').select('id,last_name,first_name,practitioner,record->source->>rdv').then(({ data }) => { if (active) setFiche(savedFicheForEvent(event, (data ?? []) as unknown as SavedFicheRef[],adminView)); }); return () => { active = false; }; }, [event,adminView]);
  if (fiche === undefined) return <p role="status" className="text-sm">Recherche de la fiche patient…</p>;
  if (!fiche) return <p className="text-sm">Aucune fiche patient enregistrée pour ce rendez-vous. Utilisez « Créer patient » pour l’encoder.</p>;
  return <div className="grid gap-2"><p className="text-sm font-semibold">Praticienne de la fiche : {fiche.practitioner ?? 'Non renseignée'} · Agenda Google : {event.practitioner}</p><Button variant="medical" className="action-identity-edit" onClick={() => onOpen(fiche.id)}>Ouvrir et modifier la fiche · {fiche.last_name.toUpperCase()} {fiche.first_name}</Button></div>;
}

export default function PatientCalendar({ date, view, bookings, history, onSaved, onOpenPatient, onOpenSavedPatient, onOpenAvailability, focusId, externalFocusId, external = [], defaultPractitioner, adminView = true }: {
  date: string; view: CalendarView; bookings: CalendarBooking[]; history: CalendarHistory[]; onSaved: () => void; focusId?: string; externalFocusId?: string;
  onOpenAvailability?: (id:string) => void; onOpenPatient?: (id: string) => void; onOpenSavedPatient?: (id: string) => void; external?: ExternalCalendarEvent[]; defaultPractitioner?: 'Peggy' | 'Lucie' | 'Sophie' | undefined; adminView?: boolean;
}) {
  const calendar = useRef<FullCalendar>(null);
  const [creating, setCreating] = useState<string | null>(null);
  const [external_, setExternal] = useState<ExternalCalendarEvent | null>(null);
  const [selected, setSelected] = useState<{ id: string; title: string; practitioner: string; archived: boolean; statusLabel: string } | null>(null);
  useEffect(()=>{const back=()=>{setCreating(null);setSelected(null);setExternal(null);};window.addEventListener('ocdp-team-back',back);return()=>window.removeEventListener('ocdp-team-back',back);},[]);
  useEffect(() => {
    const api = calendar.current?.getApi();
    api?.changeView(views[view], date);
  }, [date, view]);
  useEffect(() => {
    if (!focusId) return;
    const booking = bookings.find(b => b.id === focusId);
    if (booking) setSelected({
      id: booking.id, title: agendaTitle({ lastName: booking.last_name, firstName: booking.first_name, birthDate: booking.birth_date, address: booking.address, sector: booking.sector, location: booking.location }), practitioner: booking.practitioner,
      archived: booking.status === 'cancelled', statusLabel: booking.status === 'cancelled' ? 'Annulé' : '',
    });
  }, [focusId, bookings]);
  useEffect(()=>{if(externalFocusId)setExternal(external.find(e=>e.googleEventId===externalFocusId)??null);},[externalFocusId,external]);
  return <div className="patient-calendar" aria-label="Calendrier des rendez-vous patients">
    <FullCalendar ref={calendar} plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, luxonPlugin]}
      locale={frLocale} timeZone="Europe/Brussels" initialView={views[view]} initialDate={date}
      headerToolbar={false} firstDay={1} allDaySlot={true} weekends nowIndicator
      height={view === 'mois' ? 'auto' : 620} slotMinTime="06:00:00" slotMaxTime="23:00:00" scrollTime="08:00:00"
      slotDuration="00:30:00" slotLabelInterval="01:00:00" expandRows showNonCurrentDates={false}
      eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }} displayEventEnd
      dayHeaderFormat={view === 'jour' ? { weekday: 'long', day: 'numeric', month: 'long' } : view === 'mois' ? { weekday: 'short' } : { weekday: 'short', day: 'numeric' }}
      events={[...patientCalendarEvents(withoutLiveCalendarDuplicates(bookings,external), history), ...externalCalendarEvents(external)]}
      dateClick={info => { const local = info.dateStr.slice(0, 16); setCreating(info.allDay || local.length < 16 ? `${info.dateStr.slice(0, 10)}T09:00` : local); }}
      longPressDelay={300} eventDisplay="block" editable={false} slotEventOverlap={false}
      eventContent={info => <div className="patient-event-content"><span className="patient-event-time">{info.timeText}</span><strong>{info.event.title}</strong><span>{info.event.extendedProps['practitioner']}{info.event.extendedProps['statusLabel'] ? ` · ${info.event.extendedProps['statusLabel']}` : ''}</span></div>}
      eventDidMount={info => { info.el.setAttribute('title', `${info.timeText} · ${info.event.title} · ${info.event.extendedProps['practitioner']}`); info.el.setAttribute('tabindex', '0'); info.el.setAttribute('role', 'button'); info.el.onkeydown = e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); info.el.click(); } }; info.el.setAttribute('aria-label', `${info.timeText} · ${info.event.title} · ${info.event.extendedProps['practitioner']}`); }}
      eventClick={info => { if (info.event.extendedProps['external']) { const event=external.find(e => e.id === info.event.id);if(event?.localWindowId&&onOpenAvailability){onOpenAvailability(event.localWindowId);return;} setExternal(event ?? null); return; } setSelected({ id: String(info.event.extendedProps['bookingId']), title: info.event.title, practitioner: String(info.event.extendedProps['practitioner']), archived: Boolean(info.event.extendedProps['archived']), statusLabel: String(info.event.extendedProps['statusLabel']) }); }}
    />
    <Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelected(null); }}>
      <DialogContent className="patient-calendar-dialog">
        <DialogTitle>{selected?.title ?? 'Rendez-vous'}</DialogTitle>
        <DialogDescription>{selected?.practitioner}{selected?.archived ? ` · ${selected.statusLabel} · créneau libéré` : ''}</DialogDescription>
        {selected && onOpenPatient && <Button variant="medical" onClick={()=>{onOpenPatient(selected.id);setSelected(null);}}>Dossier patient · informations, RDV, facturation, anamnèse</Button>}
        {selected && <TeamAppointmentEditor key={selected.id} bookingId={selected.id} readOnly={selected.archived} onSaved={onSaved} adminView={adminView} />}
        <Button variant="medicalOutline" onClick={() => setSelected(null)}>Fermer</Button>
      </DialogContent>
    </Dialog>
    <Dialog open={creating !== null} onOpenChange={open => { if (!open) setCreating(null); }}>
      <DialogContent className="patient-calendar-dialog">
        <DialogTitle>Ajouter un rendez-vous</DialogTitle>
        <DialogDescription></DialogDescription>
        {creating && <TeamAppointmentEditor key={creating} initialStart={creating} initialPractitioner={defaultPractitioner} {...(!adminView && defaultPractitioner ? {onlyPractitioner:defaultPractitioner.toLowerCase() as 'peggy'|'lucie'|'sophie'} : {})} onSaved={onSaved} adminView={adminView} />}
        <Button variant="medicalOutline" onClick={() => setCreating(null)}>Fermer</Button>
      </DialogContent>
    </Dialog>
    <Dialog open={external_ !== null} onOpenChange={open => { if (!open) setExternal(null); }}>
      <DialogContent className="patient-calendar-dialog">
        <DialogTitle>{external_?.title || 'Rendez-vous de l’agenda'}</DialogTitle>
        <DialogDescription>{external_?.practitioner ?? 'Agenda du cabinet'} · {external_?.unavailability?(external_.googleEventId?(external_.allDay?'Indisponibilité sur la journée entière · modifiable':'Indisponibilité modifiable'):'Indisponibilité en lecture seule'):'horaire repris de l’agenda Google · fiche patient modifiable'}</DialogDescription>
        {external_?.unavailability&&external_.googleEventId&&<GoogleUnavailabilityEditor key={external_.id} event={external_} onSaved={()=>{setExternal(null);onSaved();}}/>}
        {external_?.description && <p className="whitespace-pre-line text-sm">{external_.description}</p>}
        {external_?.location && <p className="text-sm">{external_.location}</p>}
        {adminView&&external_&&!external_.bookingId&&!external_.unavailability&&<ExternalAppointmentAssignment key={external_.id} event={external_} onSaved={()=>{setExternal(null);onSaved();}}/>}
        {external_&&!external_.bookingId&&!external_.unavailability&&onOpenSavedPatient&&<SavedFicheButton event={external_} adminView={adminView} onOpen={id=>{onOpenSavedPatient(id);setExternal(null);}}/>}
        {external_?.bookingId&&onOpenPatient&&<Button variant="medical" onClick={()=>{if(!external_?.bookingId)return;onOpenPatient(external_.bookingId);setExternal(null);}}>Ouvrir fiche patient</Button>}
        <Button variant="medicalOutline" onClick={() => setExternal(null)}>Fermer</Button>
      </DialogContent>
    </Dialog>
  </div>;
}