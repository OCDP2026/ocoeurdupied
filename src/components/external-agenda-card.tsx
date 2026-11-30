import { useEffect, useState } from 'react';
import { TeamAppointmentP3 } from './team-appointment-p3';
import { supabase } from '@/integrations/supabase/client';
import { buildExternalP3Card, savedFicheForEvent, type SavedFicheRef } from '@/lib/external-event-fiche';
import type { CalendarBooking, ExternalCalendarEvent } from '@/lib/patient-calendar';

/** Renders a non-unavailability Google Agenda event using the unified H3 appointment card. */
export function ExternalAgendaCard({
  event,
  bookings,
  adminView,
  onOpenPatient,
  onOpenSavedPatient,
  onCreatePatient,
  onSaved,
  onClose,
}: {
  event: ExternalCalendarEvent;
  bookings: CalendarBooking[];
  adminView: boolean;
  onOpenPatient: (bookingId: string) => void;
  onOpenSavedPatient: (patientId: string) => void;
  onCreatePatient?: (() => void) | undefined;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [fiche, setFiche] = useState<SavedFicheRef | null>(null);

  useEffect(() => {
    if (event.bookingId) {
      setFiche(null);
      return;
    }
    let active = true;
    void supabase
      .from('team_patients')
      .select('id,last_name,first_name,practitioner,record')
      .then(({ data }) => {
        if (active) setFiche(savedFicheForEvent(event, (data ?? []) as unknown as SavedFicheRef[], adminView));
      });
    return () => { active = false; };
  }, [event, adminView]);

  const linkedBooking = event.bookingId ? bookings.find((b) => b.id === event.bookingId) ?? null : null;
  const cardData = buildExternalP3Card(event, fiche, linkedBooking);

  return (
    <TeamAppointmentP3
      key={event.id}
      data={cardData}
      adminView={adminView}
      agendaContext
      onOpenPatient={() => {
        if (event.bookingId) {
          onOpenPatient(event.bookingId);
          onClose();
        } else if (fiche) {
          onOpenSavedPatient(fiche.id);
          onClose();
        }
      }}
      onCreatePatient={onCreatePatient}
      onSaved={onSaved}
      onClose={onClose}
    />
  );
}