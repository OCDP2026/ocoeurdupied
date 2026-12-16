import { describe, expect, it } from 'vitest';
import { availabilitySlots, type Window } from './availability';
import { brusselsToUtc } from './booking-rules';

// Real cases reported by Sophie on 16/12/2026.
describe('Cas réels du 16/12/2026', () => {
  const lucie: Window = { id: 'l', member_id: 'lucie', weekday: 1, exception_date: null, starts: '09:00', ends: '17:30', kind: 'flexible', sectors: [], active: true };
  const date = '2026-12-21';
  const t = (h: number, m = 0) => brusselsToUtc(date, h * 60 + m);
  const poll = { start: t(10), end: t(11), isHome: true, sector: 'bruxelles-sud' };
  const base = { date, memberId: 'lucie', name: 'Lucie', windows: [lucie], bookings: [], busy: [{ ...poll, end: t(11, 30) }], now: t(0), cabinetOpen: t(9), cabinetClose: t(18) };

  it('Lucie lundi 21/12 (POLL à domicile à 10 h) reste réservable au cabinet avant et après', () => {
    const slots = availabilitySlots({ ...base, location: 'cabinet', duration: 60 });
    expect(slots).toContain(t(9));
    expect(slots).not.toContain(t(10));
    expect(slots).not.toContain(t(11));
    expect(slots).toContain(t(12));
    expect(slots).toContain(t(16));
  });
  it('Lucie lundi 21/12 reste réservable à domicile dans une autre zone, 1 h 30 après POLL', () => {
    const slots = availabilitySlots({ ...base, location: 'domicile', duration: 90, sector: 'meise-grimbergen' });
    expect(slots).toContain(t(12));
    expect(slots).toContain(t(13, 30));
    expect(slots).not.toContain(t(10, 30));
  });
});
