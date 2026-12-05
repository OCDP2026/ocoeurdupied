import { useEffect, useState } from 'react';
import { TeamAppointmentP3 } from './team-appointment-p3';
import { TeamPatientCreate } from './team-patient-create';
import { supabase } from '@/integrations/supabase/client';
import { brusselsLocalMinute, buildExternalP3Card, savedFicheForEvent, type SavedFicheRef } from '@/lib/external-event-fiche';
import { newPatient, type Patient } from '@/lib/anamnesis/model';
import type { CalendarBooking, ExternalCalendarEvent } from '@/lib/patient-calendar';
import { backfillMissingFicheContact } from '@/lib/team-patients';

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
  const [createOpen, setCreateOpen] = useState(false);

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
  const practitioner = (['Peggy', 'Lucie', 'Sophie'] as const).find(name => name.toLowerCase() === cardData.practitioner.toLowerCase());

  const pendingPrefill = (): Patient | null => {
    if (cardData.kind !== 'external') return null;
    const rec = fiche?.record;
    const doctoranytime = cardData.originLabel === 'D';
    return {
      ...newPatient(),
      nom: cardData.lastName,
      prenom: cardData.firstName,
      naissance: cardData.birthDate ?? '',
      adresse: rec?.adresse ?? '',
      cp: rec?.cp ?? '',
      commune: rec?.commune ?? '',
      adresseInfo: rec?.adresseInfo ?? cardData.comment ?? '',
      tel: cardData.phone ?? '',
      email: cardData.email ?? '',
      visits: [],
      ficheACompleter: true,
      ...(doctoranytime ? {
        referral: 'Doctoranytime',
        source: { kind: 'doctoranytime' as const, messageId: `agenda:${event.id}`, rdv: brusselsLocalMinute(event.start), motif: '' },
      } : {}),
    };
  };
  const prefill = createOpen ? pendingPrefill() : null;

  return <>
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
          const ficheId = fiche.id;
          void backfillMissingFicheContact(ficheId, fiche.record, { phone: cardData.phone, email: cardData.email })
            .then((updated) => { if (updated) onSaved(); })
            .catch(() => {})
            .finally(() => {
              onOpenSavedPatient(ficheId);
              onClose();
            });
        }
      }}
      onCreatePatient={cardData.kind === 'external' ? () => setCreateOpen(true) : onCreatePatient}
      onSaved={onSaved}
      onClose={onClose}
    />
    {prefill && <TeamPatientCreate prefill={{ record:prefill }} practitioner={practitioner} adminView={adminView} onSaved={onSaved} onClose={() => setCreateOpen(false)} />}
  </>;
}
