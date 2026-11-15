import { describe, expect, it } from 'vitest';
import { appointmentHistoryRows } from './appointment-history';
const booking = { id: 'booking', starts_at: '2026-11-15T09:00:00Z', ends_at: '2026-11-15T09:45:00Z', practitioner: 'Lucie', first_name: 'Test', last_name: 'Patient', location: 'cabinet', status: 'confirmed' };
describe('Historique des rendez-vous', () => {
  it('conserve la date, la praticienne et la référence anamnèse des rendez-vous confirmés', () => {
    expect(appointmentHistoryRows([booking], [])[0]).toMatchObject({ startsAt: booking.starts_at, practitioner: 'Lucie', bookingId: 'booking', status: 'Confirmé' });
  });
  it('affiche les annulations sans perdre le lien du dossier', () => {
    expect(appointmentHistoryRows([{ ...booking, status: 'cancelled' }], [])[0]).toMatchObject({ status: 'Annulé', bookingId: 'booking' });
  });
  it('conserve les anciens créneaux déplacés comme suspendus avec leur date initiale', () => {
    const history = { id: 'old', booking_id: 'booking', old_start: '2026-11-12T09:00:00Z', first_name: 'Test', last_name: 'Patient', practitioner: 'Peggy' };
    expect(appointmentHistoryRows([booking], [history])[1]).toMatchObject({ status: 'Suspendu', startsAt: history.old_start, practitioner: 'Peggy', bookingId: 'booking' });
  });
});