import { describe, expect, it } from "vitest";
import { defaultAccount } from "./accounting";
import { buildAccountingHighlights, monthBounds, sumAccountingPeriod } from "./accounting-dashboard";

const current = { ...defaultAccount("cabinet"), performed: true };
const previous = { ...current, amount_cents: 4000 };
const bookings = [
  { id: "current", starts_at: "2026-11-30T09:00:00+01:00", status: "confirmed" },
  { id: "previous", starts_at: "2025-11-30T09:00:00+01:00", status: "confirmed" },
];
const accounts = { current, previous };

describe("Ma compta", () => {
  it("compares 30 November 2026 with the same day in 2025", () => {
    const day = buildAccountingHighlights(bookings, accounts, "2026-11-30")[0];
    expect(day?.amountCents).toBe(5000);
    expect(day?.previousCents).toBe(4000);
    expect(day?.differenceCents).toBe(1000);
    expect(day?.variationPercent).toBe(25);
  });

  it("counts only care explicitly marked as performed", () => {
    expect(sumAccountingPeriod(bookings, { current: { ...current, performed: false }, previous }, "2026-11-01", "2026-11-30")).toBe(0);
  });

  it("never includes a cancelled appointment in the totals", () => {
    expect(sumAccountingPeriod([{ ...bookings[0]!, status: "cancelled" }], accounts, "2026-11-01", "2026-11-30")).toBe(0);
  });

  it("uses the complete selected month, including its last day", () => {
    expect(monthBounds("2026-11")).toEqual({ from: "2026-11-01", until: "2026-11-30" });
    expect(monthBounds("2028-02")).toEqual({ from: "2028-02-01", until: "2028-02-29" });
  });
});
