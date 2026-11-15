import { describe, expect, it } from 'vitest';
import { patientCalendarEvents } from './patient-calendar';

const booking = { id: 'appointment', starts_at: '2026-11-16T08:15:00Z', ends_at: '2026-11-16T09:00:00Z', practitioner: 'Peggy', first_name: 'Patient', last_name: 'Exemple', location: 'cabinet', status: 'confirmed' };
describe('patient calendar', () => {
  it('preserves the exact consultation times and assigned practitioner', () => {
    const [event] = patientCalendarEvents([booking], []);
    expect(event?.start).toBe('2026-11-16T08:15:00Z');
    expect(event?.end).toBe('2026-11-16T09:00:00Z');
    expect(event?.extendedProps.practitioner).toBe('Peggy');
  });
  it('keeps cancelled patient appointments archived', () => {
    expect(patientCalendarEvents([{ ...booking, status: 'cancelled' }], [])[0]?.extendedProps.archived).toBe(true);
  });
  it('contains no events when there are no patient appointments', () => {
    expect(patientCalendarEvents([], [])).toEqual([]);
  });
});