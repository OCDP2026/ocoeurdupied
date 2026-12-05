import { cabinetShareCents, chargeCents, netPractitionerCents, type AccountValues } from "./accounting";
import { brusselsDateKey } from "./accounting-dashboard";
import { isAccountingExcludedMarker, isRetainedCare } from "./accounting-review";
export type MonthlyStatement = {
  month: string;
  practitioner: string;
  count: number;
  gross: number;
  /** Signed Part ÔCDP (includes -80% offset for cares collected by OCDP). */
  commission: number;
  /** Pure cabinet commission/rent share (always gross - net). */
  cabinetFee: number;
  /** Total gross amount of cares collected directly by OCDP. */
  collectedByOcdp: number;
  net: number;
};
export function monthlyStatements(bookings: { id: string; starts_at: string; practitioner: string; status: string; last_name?: string; first_name?: string; access_notes?: string | null }[], accounts: Record<string, AccountValues>): MonthlyStatement[] {
  const groups = new Map<string, MonthlyStatement>();
  for (const booking of bookings) {
    if ((booking.last_name || booking.first_name || booking.access_notes) && isAccountingExcludedMarker(`${booking.last_name ?? ""} ${booking.first_name ?? ""}`, `${booking.access_notes ?? ""}`)) continue;
    const month = brusselsDateKey(booking.starts_at).slice(0, 7);
    const key = `${month}|${booking.practitioner}`;
    const row = groups.get(key) ?? { month, practitioner: booking.practitioner, count: 0, gross: 0, commission: 0, cabinetFee: 0, collectedByOcdp: 0, net: 0 };
    const account = accounts[booking.id];
    if (booking.status !== "cancelled" && account && isRetainedCare(account)) {
      row.count++;
      row.gross += account.amount_cents;
      row.commission += chargeCents(account);
      row.cabinetFee += cabinetShareCents(account);
      if (account.collected_by_sophie) row.collectedByOcdp += account.amount_cents;
      row.net += netPractitionerCents(account);
    }
    groups.set(key, row);
  }
  return [...groups.values()].sort((a, b) => a.month.localeCompare(b.month) || a.practitioner.localeCompare(b.practitioner, "fr"));
}