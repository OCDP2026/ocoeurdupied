import { describe, expect, it } from 'vitest';
import { appointmentDraft, appointmentFields } from './team-appointment-fields';

describe('appointment identification', () => {
  it('loads all patient coordinates and Brussels appointment time', () => {
    const draft = appointmentDraft({ practitioner: 'Lucie', location: 'cabinet', starts_at: '2026-11-16T08:00:00Z', first_name: 'Marie', last_name: 'Exemple', birth_date: '1976-10-13', phone: '0476000000', email: 'marie@example.com', address: 'Rue Exemple 1, 1860 Meise' });
    expect(draft).toMatchObject({ firstName: 'Marie', lastName: 'Exemple', birthDate: '1976-10-13', phone: '0476000000', email: 'marie@example.com', practitioner: 'Lucie', starts: '2026-11-16T09:00' });
  });
  it('never requests ungranted sector or clinical fields', () => {
    expect(appointmentFields.split(',')).not.toContain('sector');
    expect(appointmentFields.split(',')).not.toContain('care');
    expect(appointmentFields.split(',')).not.toContain('notes');
  });
});