import { chargeCents, netPractitionerCents, type AccountValues } from "./accounting";
import { brusselsDateKey } from "./accounting-dashboard";
import { isRetainedCare } from "./accounting-review";
export type MonthlyStatement = { month: string; practitioner: string; count: number; gross: number; commission: number; net: number };
export function monthlyStatements(bookings: { id: string; starts_at: string; practitioner: string; status: string }[], accounts: Record<string, AccountValues>): MonthlyStatement[] {
  const groups = new Map<string, MonthlyStatement>();
  for (const booking of bookings) {
    const month = brusselsDateKey(booking.starts_at).slice(0, 7);
    const key = `${month}|${booking.practitioner}`;
    const row = groups.get(key) ?? { month, practitioner: booking.practitioner, count: 0, gross: 0, commission: 0, net: 0 };
    const account = accounts[booking.id];
    if (booking.status !== "cancelled" && account && isRetainedCare(account)) {
      row.count++; row.gross += account.amount_cents; row.commission += chargeCents(account); row.net += netPractitionerCents(account);
    }
    groups.set(key, row);
  }
  return [...groups.values()].sort((a, b) => a.month.localeCompare(b.month) || a.practitioner.localeCompare(b.practitioner, "fr"));
}