import { describe, expect, it } from 'vitest';
import { savedFicheForEvent } from './external-event-fiche';

const fiches = [
  { id: 'a', last_name: 'Ô Coeur du Pied', first_name: 'Agenda', practitioner: 'Peggy', rdv: '2026-11-24T09:00' },
  { id: 'b', last_name: 'Dupont', first_name: 'Marie', practitioner: 'Lucie', rdv: null },
];

describe('savedFicheForEvent', () => {
  it('finds the Doctoranytime fiche of the same appointment time and practitioner', () => {
    expect(savedFicheForEvent({ start: '2026-11-24T08:00:00Z', title: 'Rendez-vous', practitioner: 'Peggy' }, fiches)?.id).toBe('a');
  });
  it('does not open another practitioner fiche at the same time', () => {
    expect(savedFicheForEvent({ start: '2026-11-24T08:00:00Z', title: 'Rendez-vous', practitioner: 'Lucie' }, fiches)).toBeNull();
  });
  it('falls back to the full name written in the event title', () => {
    expect(savedFicheForEvent({ start: '2026-11-30T10:00:00Z', title: 'DUPONT Marie - domicile', practitioner: 'Lucie' }, fiches)?.id).toBe('b');
  });
});
