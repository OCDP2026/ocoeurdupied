import { brusselsToUtc, computeSlots, timeToMinutes, type BookingLocation, type Interval } from './booking-rules';
export type Window = { id: string; member_id: string; weekday: number | null; exception_date: string | null; starts: string; ends: string; kind: string; sectors: string[]; active: boolean };
export type Occupancy = { id: string; practitioner: string; location: string; starts_at: string; ends_at: string };
export const TRAVEL_MINUTES = 30;
export function paddedBooking(b: Occupancy): Interval {
  const pad = b.location === 'domicile' ? TRAVEL_MINUTES * 60000 : 0;
  return { start: Date.parse(b.starts_at) - pad, end: Date.parse(b.ends_at) + pad };
}
export function availabilitySlots({ date, memberId, name, location, windows, bookings, busy = [], duration, now, cabinetOpen, cabinetClose, capacity = 1, sector, excludeId }: {
  date: string; memberId: string; name: string; location: BookingLocation; windows: Window[]; bookings: Occupancy[]; busy?: Interval[]; duration: number; now: number; cabinetOpen: number | null; cabinetClose: number | null; capacity?: number; sector?: string | undefined; excludeId?: string | undefined;
}) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const own = windows.filter(w => w.member_id === memberId && w.active);
  const exceptions = own.filter(w => w.exception_date === date && w.kind !== 'indisponible');
  const applicable = exceptions.length ? exceptions : own.filter(w => w.exception_date === null && w.weekday === weekday);
  // A recurring day off remains a hard lock even when an exception is added.
  const off = own.filter(w => w.kind === 'indisponible' && (!w.sectors.length || (location === 'domicile' && (!sector || w.sectors.includes(sector)))) && (w.exception_date === date || (w.exception_date === null && w.weekday === weekday)));
  const ownBookings = bookings.filter(b => b.id !== excludeId && b.practitioner.toLowerCase().trim() === name.toLowerCase().trim());
  const pad = location === 'domicile' ? TRAVEL_MINUTES * 60000 : 0;
  const blocked = [...busy, ...ownBookings.map(paddedBooking)].map(b => ({ start: b.start - pad, end: b.end + pad }));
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
    for (const start of computeSlots(open, close, duration, blocked, now)) {
      const end = start + duration * 60000;
      if (off.some(o => start < brusselsToUtc(date, timeToMinutes(o.ends)) && end > brusselsToUtc(date, timeToMinutes(o.starts)))) continue;
      if (location === 'cabinet') {
        const cabinet = bookings.filter(b => b.id !== excludeId && b.location === 'cabinet' && Date.parse(b.starts_at) < end && Date.parse(b.ends_at) > start);
        const moments = [start, ...cabinet.map(b => Date.parse(b.starts_at)).filter(t => t >= start && t < end)];
        if (moments.some(t => cabinet.filter(b => Date.parse(b.starts_at) <= t && Date.parse(b.ends_at) > t).length >= Math.min(capacity, 1))) continue;
      }
      slots.add(start);
    }
  }
  return [...slots].sort((a, b) => a - b);
}