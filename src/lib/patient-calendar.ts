export type CalendarBooking = {
  id: string; starts_at: string; ends_at: string; practitioner: string;
  first_name: string; last_name: string; location: string; status: string;
};
export type CalendarHistory = {
  id: string; booking_id: string; old_start: string | null;
  first_name: string; last_name: string; practitioner: string;
};

export function patientCalendarEvents(bookings: CalendarBooking[], history: CalendarHistory[]) {
  return [
    ...bookings.map(b => ({
      id: b.id, title: `${b.first_name} ${b.last_name}`, start: b.starts_at, end: b.ends_at,
      classNames: ['patient-event', `patient-${b.practitioner.toLowerCase()}`, ...(b.status === 'cancelled' ? ['patient-archived'] : [])],
      extendedProps: { bookingId: b.id, practitioner: b.practitioner, location: b.location, archived: b.status === 'cancelled', statusLabel: b.status === 'cancelled' ? 'Annulé' : '' },
    })),
    ...history.filter(h => h.old_start).map(h => ({
      id: `history-${h.id}`, title: `${h.first_name} ${h.last_name}`, start: h.old_start ?? '',
      end: new Date(Date.parse(h.old_start ?? '') + 45 * 60000).toISOString(),
      classNames: ['patient-event', 'patient-archived'],
      extendedProps: { bookingId: h.booking_id, practitioner: h.practitioner, location: '', archived: true, statusLabel: 'Déplacé' },
    })),
  ];
}