import type { CalendarBooking, CalendarHistory } from './patient-calendar';
export type AppointmentHistoryRow = { key: string; bookingId: string; startsAt: string; patient: string; practitioner: string; status: string };
export function appointmentHistoryRows(bookings: CalendarBooking[], history: CalendarHistory[]): AppointmentHistoryRow[] {
  return [
    ...bookings.map(b => ({ key: b.id, bookingId: b.id, startsAt: b.starts_at, patient: `${b.last_name} ${b.first_name}`, practitioner: b.practitioner, status: b.status === 'confirmed' ? 'Confirmé' : b.status === 'cancelled' ? 'Annulé' : 'Suspendu' })),
    ...history.flatMap(h => h.old_start ? [{ key: `history-${h.id}`, bookingId: h.booking_id, startsAt: h.old_start, patient: `${h.last_name} ${h.first_name}`, practitioner: h.practitioner, status: 'Suspendu' }] : []),
  ].sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
}