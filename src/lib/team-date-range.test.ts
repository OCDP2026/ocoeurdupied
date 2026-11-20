import { expect, it } from 'vitest';
import { teamDateRange } from './team-date-range';
it('permet de planifier sur une année entière sans dimanche', () => {
  const days = teamDateRange(Date.parse('2026-11-20T12:00:00Z'));
  expect(days[0]?.date).toBe('2026-11-20');
  expect(days.at(-1)?.date).toBe('2027-11-20');
  expect(days.some(d => d.weekday === 0)).toBe(false);
  expect(days.some(d => d.date === '2027-10-01')).toBe(true);
});