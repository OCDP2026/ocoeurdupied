import { describe, expect, it } from 'vitest';
import { practitionerSlots } from './practitioner-slots';
import { firstAvailable } from './next-availability';

describe('Sans préférence', () => {
  it.each(['2026-11-16', '2026-12-21'])('conserve Sophie, Peggy et Lucie à la date %s', date => {
    const start = Date.parse(`${date}T09:00:00Z`);
    const choices = practitionerSlots(date, ['sophie', 'peggy', 'lucie'].map(practitioner => ({ practitioner: practitioner as 'sophie' | 'peggy' | 'lucie', slots: [start] })));
    expect(choices).toHaveLength(3);
    expect(new Set(choices.map(c => c.practitioner))).toEqual(new Set(['sophie', 'peggy', 'lucie']));
  });
  it('ne privilégie aucune des trois praticiennes sur trois jours consécutifs', () => {
    const first = ['2026-12-21', '2026-12-22', '2026-12-23'].map(date => practitionerSlots(date, [
      { practitioner: 'lucie', slots: [1] }, { practitioner: 'peggy', slots: [1] }, { practitioner: 'sophie', slots: [1] },
    ])[0]?.practitioner);
    expect(new Set(first)).toEqual(new Set(['sophie', 'peggy', 'lucie']));
  });
  it('respecte les résultats filtrés par zones et horaires sans inventer de plage', () => {
    expect(practitionerSlots('2026-12-21', [
      { practitioner: 'lucie', slots: [] }, { practitioner: 'peggy', slots: [10, 20] }, { practitioner: 'sophie', slots: [20] },
    ])).toEqual([{ start: 10, practitioner: 'peggy' }, { start: 20, practitioner: 'sophie' }, { start: 20, practitioner: 'peggy' }]);
  });
  it('cherche aussi Peggy aux dates éloignées après une première disponibilité Lucie', async () => {
    const days = ['2026-11-16', '2026-12-21'];
    const load = async (date: string) => practitionerSlots(date, [
      { practitioner: 'lucie', slots: date === days[0] ? [10] : [] },
      { practitioner: 'peggy', slots: date === days[1] ? [40] : [] },
      { practitioner: 'sophie', slots: [] },
    ]);
    expect(await firstAvailable(days, 20, load)).toEqual({ date: '2026-12-21', choice: { start: 40, practitioner: 'peggy' } });
  });
});