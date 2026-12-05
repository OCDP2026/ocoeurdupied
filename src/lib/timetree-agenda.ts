import { CABINET_BLOCK_MINUTES, DOMICILE_BLOCK_MINUTES, timeToMinutes } from './booking-rules';
import { agendaTitle, extractBelgianPostalCode, isCabinetAddress } from './appointment-title';
import { withoutLiveCalendarDuplicates, type CalendarBooking, type CalendarHistory, type ExternalCalendarEvent } from './patient-calendar';
import { careOriginLabel, careOriginTitle, consolidateBookedCare, isRawDoctoranytimeText, sameBookedCare, type CareOriginLabel } from './care-duplicates';
import { splitExternalPatientName } from './external-event-fiche';

export type AgendaTone = 'sophie' | 'peggy' | 'lucie' | 'off' | 'grey' | 'central';

export type AgendaItem = {
  id: string;
  day: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  title: string;
  subtitle: string;
  practitioner: string;
  tone: AgendaTone;
  badge: string;
  kind: 'booking' | 'history' | 'external';
  archived: boolean;
  statusLabel: string;
  location?: 'cabinet' | 'domicile';
  bookingId?: string;
  historyId?: string;
  external?: ExternalCalendarEvent;
  originLabel?: CareOriginLabel;
  originTitle?: string;
};

export const DAY_SLOTS = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
] as const;

const brusselsDay = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(iso));
const brusselsTime = (iso: string) => new Date(iso).toLocaleTimeString('fr-BE', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit' });

export function practitionerTone(practitioner?: string | null, opts?: { off?: boolean; archived?: boolean }): AgendaTone {
  if (opts?.archived) return 'grey';
  const p = (practitioner ?? '').trim().toLowerCase();
  if (p === 'sophie') return 'sophie';
  if (p === 'peggy') return 'peggy';
  if (p === 'lucie') return 'lucie';
  if (opts?.off) return 'off';
  return 'central';
}

export function agendaExternalTitle(event: ExternalCalendarEvent, linkedBooking?: CalendarBooking | null): string {
  if (event.unavailability) return event.title || 'Indisponibilité';
  const name = splitExternalPatientName(event.title);
  const zone = /\bZ[1-8]\b/i.exec(`${event.title} ${event.description}`)?.[0] ?? linkedBooking?.sector ?? '';
  const location = linkedBooking
    ? (linkedBooking.location === 'domicile' ? 'domicile' : 'cabinet')
    : (externalIsHome(event) ? 'domicile' : 'cabinet');
  return agendaTitle({
    lastName: linkedBooking?.last_name ?? name.lastName,
    firstName: linkedBooking?.first_name ?? name.firstName,
    birthDate: linkedBooking?.birth_date,
    address: `${event.location} ${linkedBooking?.address ?? ''} ${event.title}`.trim(),
    postalCode: event.postalCode || linkedBooking?.postal_code,
    notes: `${event.description} ${linkedBooking?.notes ?? ''}`.trim(),
    accessNotes: linkedBooking?.access_notes,
    sector: zone,
    location,
  });
}

export function practitionerBadge(practitioner?: string | null): string {
  const p = (practitioner ?? '').trim().toLowerCase();
  if (p === 'sophie') return 'S';
  if (p === 'peggy') return 'P';
  if (p === 'lucie') return 'L';
  return 'Ô';
}

export function buildAgendaItems(
  bookings: CalendarBooking[],
  history: CalendarHistory[],
  external: ExternalCalendarEvent[],
): AgendaItem[] {
  const liveBookings = consolidateBookedCare(withoutLiveCalendarDuplicates(bookings, external));
  const visibleExternal = external.filter(event => {
    if (event.bookingId || event.allDay || event.unavailability) return true;
    const name = splitExternalPatientName(event.title);
    const candidate = {
      id: event.id, status: event.cancelled ? 'cancelled' : 'confirmed', practitioner: event.practitioner ?? '',
      starts_at: event.start, ends_at: event.end, first_name: name.firstName, last_name: name.lastName,
      address: event.location, access_notes: `${event.title} ${event.description}`,
    };
    return !liveBookings.some(booking => sameBookedCare(booking, candidate));
  });
  const items: AgendaItem[] = [];

  for (const b of liveBookings) {
    const cancelled = b.status === 'cancelled';
    const title = agendaTitle({
      lastName: b.last_name,
      firstName: b.first_name,
      birthDate: b.birth_date,
      address: b.address,
      postalCode: b.postal_code,
      sector: b.sector,
      location: b.location,
      notes: b.notes,
      accessNotes: b.access_notes,
    });
    const subtitleParts = [
      b.location === 'domicile' ? (b.address || 'Domicile') : 'Cabinet · Meise',
      cancelled ? 'Annulé' : '',
    ].filter(Boolean);
    items.push({
      id: `booking-${b.id}`,
      day: brusselsDay(b.starts_at),
      startTime: brusselsTime(b.starts_at),
      endTime: brusselsTime(b.ends_at),
      allDay: false,
      title,
      subtitle: subtitleParts.join(' · '),
      practitioner: b.practitioner,
      tone: practitionerTone(b.practitioner, { archived: cancelled }),
      badge: practitionerBadge(b.practitioner),
      kind: 'booking',
      archived: cancelled,
      statusLabel: cancelled ? 'Annulé' : '',
      location: b.location === 'domicile' ? 'domicile' : 'cabinet',
      bookingId: b.id,
      originLabel: careOriginLabel(b),
      originTitle: careOriginTitle(careOriginLabel(b)),
    });
  }
  const dedupHistory = history.filter(
    (h, i, all) =>
      h.old_start &&
      !bookings.some((b) => b.id === h.booking_id && b.practitioner.toLowerCase() === h.practitioner.toLowerCase() && Date.parse(b.starts_at) === Date.parse(h.old_start ?? '')) &&
      !external.some((e) => e.cancelled && e.bookingId === h.booking_id && (e.practitioner ?? '').toLowerCase() === h.practitioner.toLowerCase() && Date.parse(e.start) === Date.parse(h.old_start ?? '')) &&
      all.findIndex((other) => other.booking_id === h.booking_id && other.old_start === h.old_start && other.practitioner.toLowerCase() === h.practitioner.toLowerCase()) === i,
  );
  for (const h of dedupHistory) {
    if (!h.old_start) continue;
    const endIso = new Date(Date.parse(h.old_start) + 45 * 60000).toISOString();
    const reassigned = Boolean(h.old_practitioner && h.new_practitioner && h.old_practitioner.toLowerCase() !== h.new_practitioner.toLowerCase());
    items.push({
      id: `history-${h.id}`,
      day: brusselsDay(h.old_start),
      startTime: brusselsTime(h.old_start),
      endTime: brusselsTime(endIso),
      allDay: false,
      title: agendaTitle({
        lastName: h.last_name,
        firstName: h.first_name,
        birthDate: h.birth_date,
        address: h.address,
        postalCode: h.postal_code,
        sector: h.sector,
        location: h.location,
        notes: h.notes,
        accessNotes: h.access_notes,
      }),
      subtitle: reassigned ? `${h.practitioner} · Réattribué à ${h.new_practitioner}` : `${h.practitioner} · Modifié / déplacé`,
      practitioner: h.practitioner,
      tone: 'grey',
      badge: practitionerBadge(h.practitioner),
      kind: 'history',
      archived: true,
      statusLabel: reassigned ? `Réattribué à ${h.new_practitioner}` : 'Déplacé',
      bookingId: h.booking_id,
      historyId: h.id,
    });
  }

  for (const e of visibleExternal) {
    const tone = practitionerTone(e.practitioner, { off: Boolean(e.unavailability), archived: Boolean(e.cancelled) });
    const badge = practitionerBadge(e.practitioner);
    const linkedBooking = e.bookingId ? bookings.find(booking => booking.id === e.bookingId) : null;
    const originLabel = linkedBooking ? careOriginLabel(linkedBooking) : e.originLabel ?? (isRawDoctoranytimeText(`${e.title} ${e.description}`) || /doctoranytime/i.test(`${e.title} ${e.description}`) ? 'D' : 'I');
    const externalStatusLabel = e.reassignedTo
      ? `Réattribué à ${e.reassignedTo}`
      : e.cancelled
        ? 'Annulé'
        : e.localWindowId
          ? 'Indisponibilité enregistrée'
          : 'Agenda Google';
    if (e.allDay) {
      let cur = e.start.slice(0, 10);
      const limit = e.end.slice(0, 10);
      for (let i = 0; i < 45 && cur && (!limit || cur < limit); i++) {
        items.push({
          id: `${e.id}-${cur}`,
          day: cur,
          startTime: '00:00',
          endTime: '23:59',
          allDay: true,
          title: agendaExternalTitle(e, linkedBooking),
          subtitle: e.location || e.description.split('\n')[0] || (e.unavailability ? 'Journée entière' : 'Agenda Google'),
          practitioner: e.practitioner ?? 'Cabinet',
          tone,
          badge,
          kind: 'external',
          archived: Boolean(e.cancelled),
          statusLabel: externalStatusLabel,
          ...(e.bookingId ? { bookingId: e.bookingId } : {}),
          external: e,
          originLabel,
          originTitle: careOriginTitle(originLabel),
        });
        const next = new Date(`${cur}T12:00:00Z`);
        next.setUTCDate(next.getUTCDate() + 1);
        cur = next.toISOString().slice(0, 10);
      }
    } else {
      items.push({
        id: e.id,
        day: brusselsDay(e.start),
        startTime: brusselsTime(e.start),
        endTime: brusselsTime(e.end),
        allDay: false,
        title: agendaExternalTitle(e, linkedBooking),
        subtitle: e.reassignedTo ? `Réattribué à ${e.reassignedTo}` : e.location || e.description.split('\n')[0] || 'Agenda Google',
        practitioner: e.practitioner ?? 'Cabinet',
        tone,
        badge,
        kind: 'external',
        archived: Boolean(e.cancelled),
        statusLabel: externalStatusLabel,
        location: externalIsHome(e) ? 'domicile' : 'cabinet',
        ...(e.bookingId ? { bookingId: e.bookingId } : {}),
        external: e,
        originLabel,
        originTitle: careOriginTitle(originLabel),
      });
    }
  }

  return items.sort((a, b) => {
    const dc = a.day.localeCompare(b.day);
    if (dc !== 0) return dc;
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return a.startTime.localeCompare(b.startTime);
  });
}

export function monthGridDays(isoDate: string): { iso: string; dayNum: number; inMonth: boolean; isSunday: boolean }[] {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7)) - 1;
  const first = new Date(Date.UTC(year, month, 1, 12));
  const mondayOffset = (first.getUTCDay() + 6) % 7;
  const last = new Date(Date.UTC(year, month + 1, 0, 12));
  const daysInMonth = last.getUTCDate();
  const totalCells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;
  const startMs = first.getTime() - mondayOffset * 86400000;
  return Array.from({ length: totalCells }, (_, i) => {
    const d = new Date(startMs + i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    return { iso, dayNum: d.getUTCDate(), inMonth: d.getUTCMonth() === month, isSunday: d.getUTCDay() === 0 };
  });
}

export function weekDaysList(isoDate: string): { iso: string; label: string; isSunday: boolean }[] {
  const base = new Date(`${isoDate}T12:00:00Z`);
  const mondayOffset = (base.getUTCDay() + 6) % 7;
  const startMs = base.getTime() - mondayOffset * 86400000;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startMs + i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('fr-BE', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
    return { iso, label, isSunday: d.getUTCDay() === 0 };
  });
}

export function formatMonthHeading(isoDate: string): string {
  const d = new Date(`${isoDate.slice(0, 7)}-15T12:00:00Z`);
  return d.toLocaleDateString('fr-BE', { timeZone: 'UTC', month: 'long', year: 'numeric' });
}

export function formatDayDetailHeading(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const day = d.toLocaleDateString('fr-BE', { timeZone: 'UTC', day: 'numeric' });
  const month = d.toLocaleDateString('fr-BE', { timeZone: 'UTC', month: 'long' });
  const weekday = d.toLocaleDateString('fr-BE', { timeZone: 'UTC', weekday: 'long' });
  return `${day} ${month} ${weekday}`;
}

function externalIsHome(e: ExternalCalendarEvent): boolean {
  const loc = e.location.trim();
  if (isCabinetAddress(loc) || /\bcabinet\b/i.test(loc)) return false;
  const text = `${e.title} ${e.description} ${e.location}`.toLowerCase();
  if (text.includes('domicile') || /\bz[1-8]\b/i.test(e.title)) return true;
  if (/\bcabinet\b/i.test(`${e.title} ${e.description}`)) return false;
  const cp = e.postalCode || extractBelgianPostalCode(loc) || extractBelgianPostalCode(e.title);
  if (cp && cp !== '1860') return true;
  return Boolean(loc && !loc.toLowerCase().includes('eeuwfeestlaan'));
}

/** Finds an active (non-cancelled, non-moved) item covering this HH:MM slot in the Day view. */
export function slotOccupant(slot: string, dayItems: AgendaItem[]): AgendaItem | undefined {
  const slotMin = timeToMinutes(slot);
  for (const item of dayItems) {
    if (item.archived) continue;
    if (item.allDay) return item;
    const startMin = timeToMinutes(item.startTime);
    const rawEndMin = timeToMinutes(item.endTime);
    const minBlock = item.tone === 'off' ? 0 : item.location === 'domicile' ? DOMICILE_BLOCK_MINUTES : CABINET_BLOCK_MINUTES;
    const effectiveEndMin = Math.max(rawEndMin, startMin + minBlock);
    if (slotMin >= startMin && slotMin < effectiveEndMin) return item;
  }
  return undefined;
}