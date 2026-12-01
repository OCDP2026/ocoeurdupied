import { chargeCents, type AccountValues } from "./accounting";

export type AccountingBookingLike = {
  id: string;
  starts_at: string;
  status: string;
};
export type AccountingAccountLike = AccountValues & { booking_id: string };
export type AccountingPeriod = "day" | "week" | "month" | "year";
export type AccountingHighlight = {
  id: AccountingPeriod;
  label: string;
  amountCents: number;
  previousCents: number;
  differenceCents: number;
  variationPercent: number | null;
};

export function brusselsDateKey(value: Date | string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(typeof value === "string" ? new Date(value) : value);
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
    if (booking.status === "cancelled" || !account?.performed || day < from || day > until) return total;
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
  return definitions.map(({ id, label }) => {
    const range = periodRange(id, referenceDate);
    const previous = { from: samePeriodPreviousYear(range.from), until: samePeriodPreviousYear(range.until) };
    const amountCents = sumAccountingPeriod(bookings, accounts, range.from, range.until);
    const previousCents = sumAccountingPeriod(bookings, accounts, previous.from, previous.until);
    return {
      id,
      label,
      amountCents,
      previousCents,
      differenceCents: amountCents - previousCents,
      variationPercent: previousCents > 0 ? Math.round(((amountCents - previousCents) / previousCents) * 1000) / 10 : null,
    };
  });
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
