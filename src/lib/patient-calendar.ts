import { agendaTitle } from './appointment-title';
import type { CareOriginLabel } from './care-duplicates';
export type CalendarBooking = {
  id: string; starts_at: string; ends_at: string; practitioner: string;
  first_name: string; last_name: string; location: string; status: string;
  birth_date?: string | null; address?: string | null; sector?: string | null;
  phone?: string | null; email?: string | null; access_notes?: string | null;
  notes?: string | null; postal_code?: string | null;
  referral?: string | null; origin?: string | null;
};
export type CalendarHistory = {
  id: string; booking_id: string; old_start: string | null;
  first_name: string; last_name: string; practitioner: string;
  old_practitioner?: string | null;
  new_practitioner?: string | null;
  birth_date?: string | null; address?: string | null; sector?: string | null;
  location?: string | null; notes?: string | null; access_notes?: string | null;
  postal_code?: string | null;
};

export function patientCalendarEvents(bookings: CalendarBooking[], history: CalendarHistory[]) {
  return [
    ...bookings.map(b => ({
      id: b.id, title: agendaTitle({ lastName: b.last_name, firstName: b.first_name, birthDate: b.birth_date, address: b.address, postalCode: b.postal_code, sector: b.sector, location: b.location, notes: b.notes, accessNotes: b.access_notes }), start: b.starts_at, end: b.ends_at,
      classNames: ['patient-event', `patient-${b.practitioner.toLowerCase()}`, ...(b.status === 'cancelled' ? ['patient-archived'] : [])],
      extendedProps: { bookingId: b.id, practitioner: b.practitioner, location: b.location, archived: b.status === 'cancelled', statusLabel: b.status === 'cancelled' ? 'Annulé' : '' },
    })),
    ...history.filter((h,i,all) => h.old_start && !bookings.some(b=>b.id===h.booking_id&&Date.parse(b.starts_at)===Date.parse(h.old_start??'')) && all.findIndex(other=>other.booking_id===h.booking_id&&other.old_start===h.old_start)===i).map(h => ({
      id: `history-${h.id}`, title: agendaTitle({ lastName: h.last_name, firstName: h.first_name, birthDate: h.birth_date, address: h.address, postalCode: h.postal_code, sector: h.sector, location: h.location, notes: h.notes, accessNotes: h.access_notes }), start: h.old_start ?? '',
      end: new Date(Date.parse(h.old_start ?? '') + 45 * 60000).toISOString(),
      classNames: ['patient-event', 'patient-archived'],
      extendedProps: { bookingId: h.booking_id, practitioner: h.practitioner, location: '', archived: true, statusLabel: 'Déplacé' },
    })),
  ];
}
/** Read-only events copied from the Google/iCal agendas (not created through the app). */
export type ExternalCalendarEvent = {
  id: string; title: string; start: string; end: string; allDay: boolean;
  practitioner: string | null; description: string; location: string;
  bookingId?: string;
  unavailability?: boolean;
  googleEventId?: string;
  localWindowId?: string;
  /** Cancelled in Google (grey colour): shown greyed and no longer blocks the slot. */
  cancelled?: boolean;
  /** Reassigned to another practitioner: shown greyed on the original practitioner's calendar. */
  reassignedTo?: string;
  /** Verified source stored with the linked booking or detected in the external event. */
  originLabel?: CareOriginLabel;
  /** Resolved postal code when absent from the raw calendar summary/location. */
  postalCode?: string;
};
export function externalCalendarEvents(events: ExternalCalendarEvent[]) {
  return events.map(e => ({
    id: e.id, title: e.title || 'Occupé', start: e.start, end: e.end, allDay: e.allDay,
    classNames: ['patient-event', 'patient-external', e.practitioner ? `patient-${e.practitioner.toLowerCase()}` : 'patient-central', ...(e.cancelled ? ['patient-archived'] : [])],
    extendedProps: { external: true, bookingId:e.bookingId, practitioner: e.practitioner ?? 'Cabinet', statusLabel: e.reassignedTo ? `Réattribué à ${e.reassignedTo}` : e.cancelled ? 'Annulé' : e.localWindowId ? 'Indisponibilité enregistrée' : 'Agenda Google', archived: Boolean(e.cancelled) },
  }));
}

export function withoutLiveCalendarDuplicates(bookings: CalendarBooking[], external: ExternalCalendarEvent[]) {
  const liveIds=new Set(external.filter(e=>!e.cancelled).map(e=>e.bookingId).filter(Boolean));
  return bookings.filter(b=>!liveIds.has(b.id));
}
