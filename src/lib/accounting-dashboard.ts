import { chargeCents, netPractitionerCents, type AccountValues } from "./accounting";
import { practitioners } from "./booking-rules";
import { isAccountingExcludedMarker, isRetainedCare } from "./accounting-review";

export type AccountingBookingLike = {
  id: string;
  starts_at: string;
  status: string;
  last_name?: string;
  first_name?: string;
  access_notes?: string | null;
};
function isExcludedAccountingBooking(b: { last_name?: string; first_name?: string; access_notes?: string | null }): boolean {
  if (!b.last_name && !b.first_name && !b.access_notes) return false;
  return isAccountingExcludedMarker(`${b.last_name ?? ""} ${b.first_name ?? ""}`, `${b.access_notes ?? ""}`);
}
export type AccountingAccountLike = AccountValues & { booking_id: string };
export type AccountingCalendarAppointment = {
  calendarEventId: string;
  practitioner: "Peggy" | "Lucie" | "Sophie";
  starts_at: string;
  ends_at: string;
  last_name: string;
  first_name: string;
  birth_date: string | null;
  location: "cabinet" | "domicile";
  address: string;
  phone: string;
  email: string;
  title: string;
  amount_cents: number;
  validation_status?: "OK" | "À vérifier" | "Doublon" | "Exclu";
  review_reason?: string;
  duplicateOfBookingId?: string;
  comments?: string;
};
export type AccountingPractitionerSummary = {
  practitioner: string;
  performedCount: number;
  totalCount: number;
  totalCents: number;
  chargeCents: number;
  netCents: number;
};
export const UNKNOWN_BIRTH_DATE = "1900-01-01";
export type AccountingPeriod = "day" | "week" | "month" | "year";
export type AccountingHighlight = {
  id: AccountingPeriod;
  label: string;
  amountCents: number;
  previousCents: number;
  differenceCents: number;
  variationPercent: number | null;
};

const brusselsDayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" });
const brusselsDayCache = new Map<string, string>();
export function brusselsDateKey(value: Date | string): string {
  if (typeof value === "string") {
    const cached = brusselsDayCache.get(value);
    if (cached) return cached;
    const formatted = brusselsDayFormatter.format(new Date(value));
    if (brusselsDayCache.size >= 8000) brusselsDayCache.clear();
    brusselsDayCache.set(value, formatted);
    return formatted;
  }
  return brusselsDayFormatter.format(value);
}

function dateFromKey(key: string): Date {
  return new Date(`${key}T12:00:00Z`);
}
function keyFromDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
export function addDays(key: string, days: number): string {
  const date = dateFromKey(key);
  date.setUTCDate(date.getUTCDate() + days);
  return keyFromDate(date);
}
export function monthBounds(month: string): { from: string; until: string } {
  const [yearValue, monthValue] = month.split("-").map(Number);
  const year = yearValue ?? 1970;
  const monthNumber = monthValue ?? 1;
  return {
    from: `${month}-01`,
    until: keyFromDate(new Date(Date.UTC(year, monthNumber, 0, 12))),
  };
}
function samePeriodPreviousYear(key: string): string {
  const [yearValue, monthValue, dayValue] = key.split("-").map(Number);
  const year = yearValue ?? 1970;
  const month = monthValue ?? 1;
  const day = dayValue ?? 1;
  const previousYear = year - 1;
  const lastDay = new Date(Date.UTC(previousYear, month, 0)).getUTCDate();
  return `${previousYear}-${String(month).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}
function periodRange(id: AccountingPeriod, today: string): { from: string; until: string } {
  if (id === "day") return { from: today, until: today };
  if (id === "week") {
    const weekday = (dateFromKey(today).getUTCDay() + 6) % 7;
    const from = addDays(today, -weekday);
    return { from, until: addDays(from, 6) };
  }
  if (id === "month") {
    const month = today.slice(0, 7);
    return monthBounds(month);
  }
  const year = Number(today.slice(0, 4));
  return { from: `${year}-01-01`, until: `${year}-12-31` };
}

export function sumAccountingPeriod(
  bookings: AccountingBookingLike[],
  accounts: Record<string, AccountValues>,
  from: string,
  until: string,
): number {
  return bookings.reduce((total, booking) => {
    const account = accounts[booking.id];
    const day = brusselsDateKey(booking.starts_at);
    if (booking.status === "cancelled" || isExcludedAccountingBooking(booking) || !account || !isRetainedCare(account) || day < from || day > until) return total;
    return total + account.amount_cents;
  }, 0);
}

export function buildAccountingHighlights(
  bookings: AccountingBookingLike[],
  accounts: Record<string, AccountValues>,
  referenceDate: string,
): AccountingHighlight[] {
  const definitions: { id: AccountingPeriod; label: string }[] = [
    { id: "day", label: "Aujourd’hui" },
    { id: "week", label: "Cette semaine" },
    { id: "month", label: "Ce mois" },
    { id: "year", label: "Cette année" },
  ];
  const buckets = definitions.map(({ id, label }) => {
    const range = periodRange(id, referenceDate);
    const previous = { from: samePeriodPreviousYear(range.from), until: samePeriodPreviousYear(range.until) };
    return { id, label, range, previous, amountCents: 0, previousCents: 0 };
  });
  for (const booking of bookings) {
    if (booking.status === "cancelled") continue;
    const account = accounts[booking.id];
    if (!account || !isRetainedCare(account)) continue;
    if (isExcludedAccountingBooking(booking)) continue;
    const day = brusselsDateKey(booking.starts_at);
    for (const bucket of buckets) {
      if (day >= bucket.range.from && day <= bucket.range.until) bucket.amountCents += account.amount_cents;
      if (day >= bucket.previous.from && day <= bucket.previous.until) bucket.previousCents += account.amount_cents;
    }
  }
  return buckets.map(({ id, label, amountCents, previousCents }) => ({
    id,
    label,
    amountCents,
    previousCents,
    differenceCents: amountCents - previousCents,
    variationPercent: previousCents > 0 ? Math.round(((amountCents - previousCents) / previousCents) * 1000) / 10 : null,
  }));
}

export function paymentMethodLabel(method: string | null | undefined): string {
  if (method === "cash") return "Espèces";
  if (method === "payconiq") return "Bancontact / QR / en ligne";
  if (method === "transfer") return "Virement";
  if (method === "invoice") return "Facture";
  return "Non renseigné";
}

export function chronologicalBookings<T extends { starts_at: string }>(bookings: T[]): T[] {
  return [...bookings].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}
export function canMarkCarePerformed(startsAt: string, now: number): boolean {
  const start = Date.parse(startsAt);
  if (!Number.isFinite(start)) return false;
  return brusselsDateKey(startsAt) <= brusselsDateKey(new Date(now));
}

export function periodImportEntries<T extends { id: string; starts_at: string; status: string }>(
  bookings: T[],
  now: number,
): { booking: T; selectable: boolean }[] {
  return chronologicalBookings(bookings.filter(b => b.status !== "cancelled")).map(booking => ({
    booking,
    selectable: canMarkCarePerformed(booking.starts_at, now),
  }));
}

export function inferCalendarPractitioner(event: {
  practitioner?: string | null | undefined;
  colorId?: string | null | undefined;
}): "Peggy" | "Lucie" | "Sophie" | null {
  const direct = (event.practitioner ?? "").trim().toLowerCase();
  if (direct === "peggy") return "Peggy";
  if (direct === "lucie") return "Lucie";
  if (direct === "sophie") return "Sophie";
  if (event.colorId) {
    const matched = practitioners.find(p => (p.colorIds as readonly string[]).includes(event.colorId!));
    if (matched) return matched.name;
  }
  return null;
}

export type CombinedImportEntry<T extends { id: string; starts_at: string; status: string; practitioner: string }> =
  | { key: string; source: "booking"; booking: T; starts_at: string; practitioner: string; selectable: boolean }
  | { key: string; source: "google"; calendar: AccountingCalendarAppointment; starts_at: string; practitioner: string; selectable: boolean };

export function combinePeriodImportEntries<T extends { id: string; starts_at: string; status: string; practitioner: string; calendar_event_id?: string | null; last_name?: string; first_name?: string; access_notes?: string | null }>(
  bookings: T[],
  calendarEvents: AccountingCalendarAppointment[],
  now: number,
): CombinedImportEntry<T>[] {
  const activeBookings = bookings.filter(b => b.status !== "cancelled" && !isExcludedAccountingBooking(b));
  const linkedIds = new Set(
    bookings.flatMap(b => [b.calendar_event_id, b.id.replaceAll("-", "")].filter((v): v is string => Boolean(v))),
  );
  const bookingEntries: CombinedImportEntry<T>[] = activeBookings.map(booking => ({
    key: `b:${booking.id}`,
    source: "booking",
    booking,
    starts_at: booking.starts_at,
    practitioner: booking.practitioner,
    selectable: canMarkCarePerformed(booking.starts_at, now),
  }));
  const calendarEntries: CombinedImportEntry<T>[] = calendarEvents
    .filter(ev => {
      if (isAccountingExcludedMarker(ev.title || `${ev.last_name} ${ev.first_name}`, ev.comments ?? "")) return false;
      const cleanId = ev.calendarEventId.replace(/ocdp$/, "");
      if (linkedIds.has(ev.calendarEventId) || linkedIds.has(cleanId)) return false;
      return true;
    })
    .map(calendar => ({
      key: `g:${calendar.calendarEventId}`,
      source: "google",
      calendar,
      starts_at: calendar.starts_at,
      practitioner: calendar.practitioner,
      selectable: canMarkCarePerformed(calendar.starts_at, now) && (!calendar.validation_status || calendar.validation_status === "OK"),
    }));
  return [...bookingEntries, ...calendarEntries].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

export function summarizeByPractitioner<T extends { id: string; practitioner: string; location: string; starts_at?: string; status: string; last_name?: string; first_name?: string; access_notes?: string | null }>(
  bookings: T[],
  accounts: Record<string, AccountValues>,
  defaultAccountForLocation: (location: string, startsAt?: string) => AccountValues,
): AccountingPractitionerSummary[] {
  const order = ["Sophie", "Peggy", "Lucie"];
  const buckets = new Map<string, AccountingPractitionerSummary>();
  for (const b of bookings) {
    if (b.status === "cancelled" || isExcludedAccountingBooking(b)) continue;
    const acc = accounts[b.id] ?? defaultAccountForLocation(b.location, b.starts_at);
    if (acc.validation_status === "Doublon" || acc.validation_status === "Exclu") continue;
    const name = b.practitioner || "Autre";
    const current = buckets.get(name) ?? {
      practitioner: name,
      performedCount: 0,
      totalCount: 0,
      totalCents: 0,
      chargeCents: 0,
      netCents: 0,
    };
    current.totalCount += 1;
    if (isRetainedCare(acc)) {
      const fee = chargeCents(acc);
      current.performedCount += 1;
      current.totalCents += acc.amount_cents;
      current.chargeCents += fee;
      current.netCents += netPractitionerCents(acc);
    }
    buckets.set(name, current);
  }
  return [...buckets.values()].sort((a, b) => {
    const ia = order.indexOf(a.practitioner);
    const ib = order.indexOf(b.practitioner);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return a.practitioner.localeCompare(b.practitioner, "fr");
  });
}
