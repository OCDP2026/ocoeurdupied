import {
  brusselsToUtc,
  CABINET_BLOCK_MINUTES,
  computeSlots,
  DOMICILE_BLOCK_MINUTES,
  timeToMinutes,
  type BookingLocation,
  type Interval,
} from './booking-rules';
import { sectorFromAddress } from './home-sectors';

export type Window = { id: string; member_id: string; weekday: number | null; exception_date: string | null; starts: string; ends: string; kind: string; sectors: string[]; active: boolean };
export type Occupancy = { id: string; practitioner: string; location: string; starts_at: string; ends_at: string; sector?: string | null; address?: string | null };
export type BusyBlock = Interval & { sector?: string | null; isHome?: boolean };
export const HALF_DAY_CUTOFF_MINUTES = 13 * 60;
export { CABINET_BLOCK_MINUTES, DOMICILE_BLOCK_MINUTES };

export function minBlockMinutes(location: string) {
  return location === 'domicile' ? DOMICILE_BLOCK_MINUTES : CABINET_BLOCK_MINUTES;
}

/** Strict minimum blocking interval for an existing booking (1h00 cabinet, 1h15 domicile). */
export function paddedBooking(b: Occupancy): Interval {
  const start = Date.parse(b.starts_at);
  const end = Math.max(Date.parse(b.ends_at), start + minBlockMinutes(b.location) * 60000);
  return { start, end };
}

function brusselsDateAndMinutes(ms: number): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Brussels',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(ms));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return {
    date: `${g('year')}-${g('month')}-${g('day')}`,
    minutes: Number(g('hour')) * 60 + Number(g('minute')),
  };
}

function halfDayOf(ms: number, date: string): 'morning' | 'afternoon' | null {
  const local = brusselsDateAndMinutes(ms);
  if (local.date !== date) return null;
  return local.minutes < HALF_DAY_CUTOFF_MINUTES ? 'morning' : 'afternoon';
}

function bookingSector(b: Occupancy): string | null {
  if (b.sector) return b.sector;
  if (b.address) return sectorFromAddress(b.address)?.slug ?? null;
  return null;
}

export function availabilitySlots({ date, memberId, name, location, windows, bookings, busy = [], duration, now, cabinetOpen, cabinetClose, capacity = 1, sector, excludeId }: {
  date: string; memberId: string; name: string; location: BookingLocation; windows: Window[]; bookings: Occupancy[]; busy?: BusyBlock[]; duration: number; now: number; cabinetOpen: number | null; cabinetClose: number | null; capacity?: number; sector?: string | undefined; excludeId?: string | undefined;
}) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const own = windows.filter(w => w.member_id === memberId && w.active);
  const exceptions = own.filter(w => w.exception_date === date && w.kind !== 'indisponible');
  const applicable = exceptions.length ? exceptions : own.filter(w => w.exception_date === null && w.weekday === weekday);
  // A recurring day off remains a hard lock even when an exception is added.
  const off = own.filter(w => w.kind === 'indisponible' && (!w.sectors.length || (location === 'domicile' && (!sector || w.sectors.includes(sector)))) && (w.exception_date === date || (w.exception_date === null && w.weekday === weekday)));
  const ownBookings = bookings.filter(b => b.id !== excludeId && b.practitioner.toLowerCase().trim() === name.toLowerCase().trim());
  const effectiveDuration = Math.max(duration, minBlockMinutes(location));
  const blocked: Interval[] = [...busy, ...ownBookings.map(paddedBooking)];
  const halfDaySectors: Record<'morning' | 'afternoon', Set<string>> = { morning: new Set(), afternoon: new Set() };
  if (location === 'domicile' && sector) {
    for (const b of ownBookings) {
      if (b.location !== 'domicile') continue;
      const s = bookingSector(b);
      if (!s) continue;
      const half = halfDayOf(Date.parse(b.starts_at), date);
      if (half) halfDaySectors[half].add(s);
    }
    for (const item of busy) {
      if (!item.isHome || !item.sector) continue;
      const half = halfDayOf(item.start, date);
      if (half) halfDaySectors[half].add(item.sector);
    }
  }
  // A home tour outranks a simultaneous cabinet/flexible window, without assigning Sophie.
  if (location === 'cabinet') blocked.push(...applicable.filter(w => w.kind === 'domicile').map(w => ({ start: brusselsToUtc(date, timeToMinutes(w.starts)), end: brusselsToUtc(date, timeToMinutes(w.ends)) })));
  const slots = new Set<number>();
  for (const w of applicable) {
    if (w.kind !== location && w.kind !== 'flexible') continue;
    if (location === 'domicile' && sector && w.sectors.length && !w.sectors.includes(sector)) continue;
    let open = brusselsToUtc(date, timeToMinutes(w.starts));
    let close = brusselsToUtc(date, timeToMinutes(w.ends));
    if (location === 'cabinet') {
      if (cabinetOpen === null || cabinetClose === null) continue;
      open = Math.max(open, cabinetOpen); close = Math.min(close, cabinetClose);
    }
    if (w.kind === 'flexible' && ownBookings.some(b => Date.parse(b.starts_at) < brusselsToUtc(date, timeToMinutes(w.ends)) && Date.parse(b.ends_at) > brusselsToUtc(date, timeToMinutes(w.starts)) && b.location !== location)) continue;
    for (const start of computeSlots(open, close, effectiveDuration, blocked, now)) {
      const end = start + effectiveDuration * 60000;
      if (off.some(o => start < brusselsToUtc(date, timeToMinutes(o.ends)) && end > brusselsToUtc(date, timeToMinutes(o.starts)))) continue;
      if (location === 'domicile' && sector) {
        const half = halfDayOf(start, date);
        if (half && [...halfDaySectors[half]].some((engaged) => engaged !== sector)) continue;
      }
      if (location === 'cabinet') {
        const cabinet = bookings
          .filter(b => b.id !== excludeId && b.location === 'cabinet')
          .map(paddedBooking)
          .filter(r => r.start < end && r.end > start);
        const moments = [start, ...cabinet.map(r => r.start).filter(t => t >= start && t < end)];
        if (moments.some(t => cabinet.filter(r => r.start <= t && r.end > t).length >= Math.min(capacity, 1))) continue;
      }
      slots.add(start);
    }
  }
  return [...slots].sort((a, b) => a - b);
}