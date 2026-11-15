import { describe, expect, it, vi } from 'vitest';
import { nextAlternatives } from './next-availability';

describe('unavailable appointment alternatives', () => {
  it('skips unavailable days and keeps date, time and all available practitioners', async () => {
    const load = vi.fn(async (day: string) => day === '2026-12-01' ? [] : [
      { start: 40, practitioner: 'lucie' }, { start: 30, practitioner: 'peggy' }, { start: 30, practitioner: 'sophie' },
    ]);
    expect(await nextAlternatives(['2026-12-02', '2026-12-01'], 20, load)).toEqual([
      { start: 30, practitioner: 'peggy' }, { start: 30, practitioner: 'sophie' }, { start: 40, practitioner: 'lucie' },
    ]);
    expect(load.mock.calls.map(([day]) => day)).toEqual(['2026-12-01', '2026-12-02']);
  });
  it('never returns an expired or rejected slot', async () => {
    expect(await nextAlternatives(['2026-12-01'], 20, async () => [{ start: 10 }, { start: 20 }])).toEqual([]);
  });
  it('does not advertise alternatives when calendars cannot be verified', async () => {
    await expect(nextAlternatives(['2026-12-01'], 20, async () => { throw new Error('unreadable'); })).rejects.toThrow('unreadable');
  });
});