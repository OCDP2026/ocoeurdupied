import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseIcalEvents } from './ical-events';
import { listEvents, listTeamEvents } from './google-calendar.server';

vi.mock('./ical-calendar.server', () => ({ listIcalEvents: vi.fn(async () => { throw new Error('Dates iCal invalides'); }) }));

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function mockCalendars() {
  vi.stubEnv('LOVABLE_API_KEY', 'test');
  vi.stubEnv('GOOGLE_CALENDAR_API_KEY', 'test');
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify({ items: url.includes('e0fb21e5619fbb2') ? [{ id: 'cronofy-test', summary: 'Trilili', start: { dateTime: '2026-11-23T14:00:00+01:00' }, end: { dateTime: '2026-11-23T14:45:00+01:00' } }] : [] }), { status: 200 })));
}

describe('team calendar source failures', () => {
  it('keeps the confirmed Peggy appointment at 14:00 when iCal fails', async () => {
    mockCalendars();
    const result = await listTeamEvents('2026-11-23T00:00:00Z', '2026-11-24T00:00:00Z');
    expect(result.events.find(e => e.id === 'cronofy-test')).toMatchObject({ practitioner: 'peggy', start: { dateTime: '2026-11-23T14:00:00+01:00' } });
    expect(result.error).not.toBe('');
  });
  it('still refuses booking availability when iCal fails', async () => {
    mockCalendars();
    await expect(listEvents('2026-11-23T00:00:00Z', '2026-11-24T00:00:00Z')).rejects.toThrow('Réservation interrompue');
  });
});

const historicalFeed = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:old\r\nDTSTART:20261121T120000Z\r\nDTEND:20261121T120000Z\r\nEND:VEVENT\r\nEND:VCALENDAR';
describe('historical iCal validation', () => {
  it('does not block November 23 with a zero-duration entry on November 21', () => {
    expect(parseIcalEvents(historicalFeed, '2026-11-23T00:00:00Z', '2026-11-24T00:00:00Z')).toEqual([]);
  });
  it('ignores a zero-length marker inside the booking period instead of blocking the whole day (TimeTree holidays, 16/12/2026)', () => {
    expect(parseIcalEvents(historicalFeed, '2026-11-21T00:00:00Z', '2026-11-22T00:00:00Z')).toEqual([]);
    const holiday = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:noel\r\nSUMMARY:NOËL\r\nDTSTART:20261225T000000Z\r\nDTEND:20261225T000000Z\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:rdv\r\nSUMMARY:RDV\r\nDTSTART:20261225T090000Z\r\nDTEND:20261225T100000Z\r\nEND:VEVENT\r\nEND:VCALENDAR';
    const events = parseIcalEvents(holiday, '2026-12-24T00:00:00Z', '2026-12-27T00:00:00Z');
    expect(events).toHaveLength(1);
    expect(events[0]?.summary).toBe('RDV');
  });
});