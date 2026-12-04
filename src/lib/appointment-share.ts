import { whatsappNumber } from './document-policy';
import { patientAge } from './anamnesis/visit-details';
import { withoutLiveCalendarDuplicates, type CalendarBooking, type CalendarHistory, type ExternalCalendarEvent } from './patient-calendar';

export const CABINET_MAPS_ADDRESS = 'Eeuwfeestlaan 6, 1860 Meise';
export const CABINET_ADDRESS_LABEL = 'Cabinet · Eeuwfeestlaan 6, 1860 Meise';

export type CopyDotTone = 'peggy' | 'lucie' | 'sophie' | 'grey';

export function appointmentPlaceLabel(location?: string | null, address?: string | null): string {
  if (location === 'domicile') return address?.trim() || 'Adresse domicile non renseignée';
  return CABINET_ADDRESS_LABEL;
}

export function appointmentMapsAddress(location?: string | null, address?: string | null): string {
  if (location === 'domicile') return address?.trim() || '';
  return CABINET_MAPS_ADDRESS;
}

export function formatP3DateLine(startsAt: string, endsAt?: string | null): { dayLabel: string; timeRange: string } {
  const startDate = new Date(startsAt);
  const weekdayRaw = startDate.toLocaleDateString('fr-BE', { timeZone: 'Europe/Brussels', weekday: 'short' }).replace(/\.$/, '');
  const weekday = weekdayRaw.charAt(0).toUpperCase() + weekdayRaw.slice(1) + '.';
  const parts = new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', year: '2-digit' }).format(startDate);
  const startTime = startDate.toLocaleTimeString('fr-BE', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit' });
  const endTime = endsAt ? new Date(endsAt).toLocaleTimeString('fr-BE', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit' }) : '';
  return {
    dayLabel: `${weekday} ${parts}`,
    timeRange: endTime ? `${startTime} → ${endTime}` : startTime,
  };
}

export function formatBirthAndAge(birthDate?: string | null): string {
  if (!birthDate || birthDate === '1900-01-01' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return '';
  const parsed = new Date(`${birthDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return '';
  const fr = parsed.toLocaleDateString('fr-BE');
  const age = patientAge(birthDate);
  return age !== null ? `${fr} – ${age} ans` : fr;
}

export function whatsappAppointmentUrl(
  phone: string,
  info: { firstName?: string; startsAt: string; endsAt?: string | null; practitioner: string; location?: string | null; address?: string | null },
): string | null {
  const number = whatsappNumber(phone);
  if (!/^\d{8,15}$/.test(number)) return null;
  const { dayLabel, timeRange } = formatP3DateLine(info.startsAt, info.endsAt);
  const place = appointmentPlaceLabel(info.location, info.address);
  const greeting = info.firstName?.trim() ? `Bonjour ${info.firstName.trim()},` : 'Bonjour,';
  const text = `${greeting}\nRappel de votre rendez-vous Ô Cœur du Pied :\n📅 ${dayLabel} · ${timeRange}\n👩 Praticienne : ${info.practitioner}\n📍 ${place}\nPour toute question : 0476 79 43 09.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export function toggleCopyDate(selected: string[], iso: string): string[] {
  return selected.includes(iso)
    ? selected.filter((d) => d !== iso)
    : [...selected, iso].sort();
}

function dotTone(practitioner?: string | null, archived?: boolean): CopyDotTone | null {
  if (archived) return 'grey';
  const p = (practitioner ?? '').trim().toLowerCase();
  if (p === 'peggy') return 'peggy';
  if (p === 'lucie') return 'lucie';
  if (p === 'sophie') return 'sophie';
  return null;
}

const brusselsIsoDay = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(iso));

export function buildCopyCalendarDots(
  bookings: CalendarBooking[],
  history: CalendarHistory[],
  external: ExternalCalendarEvent[],
): Record<string, CopyDotTone[]> {
  const map = new Map<string, Set<CopyDotTone>>();
  const add = (day: string, tone: CopyDotTone | null) => {
    if (!day || !tone) return;
    const set = map.get(day) ?? new Set<CopyDotTone>();
    set.add(tone);
    map.set(day, set);
  };
  for (const b of withoutLiveCalendarDuplicates(bookings, external)) {
    add(brusselsIsoDay(b.starts_at), dotTone(b.practitioner, b.status === 'cancelled'));
  }
  for (const h of history) {
    if (h.old_start) add(brusselsIsoDay(h.old_start), 'grey');
  }
  for (const e of external) {
    if (e.unavailability) continue;
    const day = e.allDay ? e.start.slice(0, 10) : brusselsIsoDay(e.start);
    add(day, dotTone(e.practitioner, false));
  }
  const order: CopyDotTone[] = ['peggy', 'lucie', 'sophie', 'grey'];
  const out: Record<string, CopyDotTone[]> = {};
  for (const [day, set] of map.entries()) {
    out[day] = order.filter((t) => set.has(t));
  }
  return out;
}