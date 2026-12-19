import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { calendarBusyBlocks } from './booking-availability.server';
import { clearBookingEventsCache, listEvents, listEventsForLookup } from './google-calendar.server';
import { BOOKING_WINDOW_DAYS, upcomingDates } from './booking-rules';

const inserted: { source: string; motif: string }[] = [];
vi.mock('@/integrations/supabase/client.server', () => ({
  supabaseAdmin: { from: () => ({ insert: async (rows: { source: string; motif: string }[]) => { inserted.push(...rows); return { error: null }; } }) },
}));

const LUCIE = '754f35a647c7e721';
const PEGGY = 'e0fb21e5619fbb2';
const FEED = (uid: string, hour: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:${uid}\r\nSUMMARY:RDV\r\nDTSTART:20270315T${hour}0000Z\r\nDTEND:20270315T${hour}4500Z\r\nEND:VEVENT\r\nEND:VCALENDAR`;
const FROM = '2027-03-15T00:00:00Z';
const TO = '2027-03-16T00:00:00Z';

function mockSources(broken: { ical?: string; google?: string }) {
  vi.stubEnv('LOVABLE_API_KEY', 'test');
  vi.stubEnv('GOOGLE_CALENDAR_API_KEY', 'test');
  for (const name of ['CENTRAL', 'PEGGY', 'LUCIE', 'SOPHIE']) vi.stubEnv(`ICAL_${name}_URL`, `https://calendar.google.com/calendar/ical/${name.toLowerCase()}/basic.ics`);
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = String(input);
    if (url.includes('/calendar/ical/')) {
      if (broken.ical && url.includes(`/ical/${broken.ical}/`)) return new Response('indisponible', { status: 404 });
      return new Response(url.includes('/ical/peggy/') ? FEED('peggy-feed', '10') : 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR', { status: 200 });
    }
    if (broken.google && url.includes(broken.google)) return new Response('refusé', { status: 403 });
    const items = url.includes(PEGGY) ? [{ id: 'peggy-live', start: { dateTime: '2027-03-15T14:00:00+01:00' }, end: { dateTime: '2027-03-15T15:00:00+01:00' } }] : [];
    return new Response(JSON.stringify({ items }), { status: 200 });
  }));
}

beforeEach(() => { inserted.length = 0; clearBookingEventsCache(); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('reservation window', () => {
  it('opens twelve months of dates', () => {
    expect(BOOKING_WINDOW_DAYS).toBe(365);
    const now = Date.parse('2026-12-19T12:00:00Z');
    const dates = upcomingDates(now);
    expect(dates).toHaveLength(365);
    expect(dates.at(-1)?.date).toBe('2027-12-18');
  });
});

describe('unreadable calendar entries', () => {
  it('ignores and logs an entry without a readable start or end instead of failing', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const blocks = calendarBusyBlocks([
      { id: 'sans-fin', summary: 'Nom Patient', practitioner: 'lucie', start: { dateTime: '2027-03-15T09:00:00+01:00' }, end: {} },
      { id: 'illisible', practitioner: 'lucie', start: { dateTime: 'pas une date' }, end: { dateTime: '2027-03-15T10:00:00+01:00' } },
      { id: 'ok', practitioner: 'lucie', start: { dateTime: '2027-03-15T11:00:00+01:00' }, end: { dateTime: '2027-03-15T12:00:00+01:00' } },
    ], 'lucie');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.start).toBe(Date.parse('2027-03-15T11:00:00+01:00'));
    expect(log).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledWith('Calendar event ignored', { calendar: 'iCal lucie', eventId: 'sans-fin', motif: 'heure de fin absente' });
    expect(JSON.stringify(log.mock.calls)).not.toContain('Nom Patient');
  });
});

describe('slot search with one failing source', () => {
  it('skips and journals one unreadable iCal feed, keeping every practitioner', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockSources({ ical: 'lucie' });
    const read = await listEventsForLookup(FROM, TO);
    expect(read.unavailable.size).toBe(0);
    expect(read.events.some((e) => e.id === 'peggy-live')).toBe(true);
    expect(read.events.some((e) => e.iCalUID === 'peggy-feed' || e.id === 'peggy-feed')).toBe(true);
    expect(inserted).toEqual([{ source: 'iCal lucie', motif: 'HTTP 404' }]);
  });
  it('removes only Lucie when her Google agenda is unreachable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockSources({ google: LUCIE });
    const read = await listEventsForLookup('2027-03-16T00:00:00Z', '2027-03-17T00:00:00Z');
    expect([...read.unavailable]).toEqual(['lucie']);
    expect(inserted).toContainEqual({ source: 'Google lucie', motif: 'HTTP 403' });
  });
  it('still refuses the confirmation read when any source fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockSources({ ical: 'lucie' });
    await expect(listEvents('2027-03-17T00:00:00Z', '2027-03-18T00:00:00Z')).rejects.toThrow('Réservation interrompue');
  });
});
