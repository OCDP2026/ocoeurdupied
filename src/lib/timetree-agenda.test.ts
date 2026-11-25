import { describe, expect, it } from 'vitest';
import { buildAgendaItems, monthGridDays, practitionerTone } from './timetree-agenda';

describe('timetree agenda rules', () => {
  it('assigns Sophie blue, Peggy yellow, Lucie mauve and grey for moved or cancelled items', () => {
    expect(practitionerTone('Sophie')).toBe('sophie');
    expect(practitionerTone('Peggy')).toBe('peggy');
    expect(practitionerTone('Lucie')).toBe('lucie');
    expect(practitionerTone('Peggy', { archived: true })).toBe('grey');
    expect(practitionerTone('Lucie', { off: true })).toBe('off');
  });

  it('builds month grids starting on Monday with full 7-day weeks', () => {
    const cells = monthGridDays('2026-11-25');
    expect(cells.length % 7).toBe(0);
    expect(cells[0]?.iso).toBe('2026-10-26');
    expect(cells.some((c) => c.iso === '2026-11-25' && c.inMonth)).toBe(true);
    expect(cells.at(-1)?.isSunday).toBe(true);
  });

  it('keeps moved history cards in grey and sorts timed appointments chronologically', () => {
    const items = buildAgendaItems(
      [
        {
          id: 'b-1',
          starts_at: '2026-11-27T08:00:00Z',
          ends_at: '2026-11-27T08:45:00Z',
          last_name: 'Dupont',
          first_name: 'Marie',
          practitioner: 'Peggy',
          location: 'cabinet',
          status: 'confirmed',
        },
      ],
      [
        {
          id: 'h-1',
          booking_id: 'b-1',
          old_start: '2026-11-27T10:00:00Z',
          last_name: 'Dupont',
          first_name: 'Marie',
          practitioner: 'Peggy',
        },
      ],
      [],
    );
    expect(items).toHaveLength(2);
    expect(items[0]?.tone).toBe('peggy');
    expect(items[1]?.tone).toBe('grey');
    expect(items[1]?.historyId).toBe('h-1');
    expect(items[1]?.archived).toBe(true);
  });
});