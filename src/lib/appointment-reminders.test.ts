import { describe, expect, it } from 'vitest';
import { dueReminders } from './appointment-reminders';
const now = Date.parse('2026-11-22T08:00:00Z');
const row = (start: string) => ({ id: start, start, patient: 'TEST Jules', location: 'Cabinet', practitioner: 'Peggy' });
describe('Rappels des rendez-vous', () => {
  it('affiche un rappel exactement 30 minutes avant', () => {
    expect(dueReminders([row('2026-11-22T08:30:00Z')], now, 30)).toHaveLength(1);
    expect(dueReminders([row('2026-11-22T08:30:01Z')], now, 30)).toHaveLength(0);
  });
  it('ne rappelle pas un rendez-vous déjà commencé', () => {
    expect(dueReminders([row('2026-11-22T08:00:00Z'), row('2026-11-22T07:59:00Z')], now, 30)).toHaveLength(0);
  });
});