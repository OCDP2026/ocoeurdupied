import { describe, it, expect } from "vitest";
import {
  cancellationTerms,
  requiresDeposit,
  canReschedule,
  DAY_MS,
  DEPOSIT_CENTS,
} from "@/lib/cabinet-policy";
const now = Date.parse("2026-11-09T08:00:00Z");
describe("Règlement du cabinet", () => {
  it("requires a distinct 20 euro deposit strictly under 24 hours", () => {
    expect(DEPOSIT_CENTS).toBe(2000);
    expect(requiresDeposit(now + DAY_MS - 1, now)).toBe(true);
    expect(requiresDeposit(now + DAY_MS, now)).toBe(false);
  });
  it("charges 25 euros for cancellation strictly under 24 hours", () => {
    expect(cancellationTerms(now + DAY_MS - 1, now).feeCents).toBe(2500);
    expect(cancellationTerms(now + DAY_MS, now).feeCents).toBe(0);
  });
  it("requires medical evidence within 24 hours of cancellation", () => {
    expect(cancellationTerms(now + 3600000, now).medicalDeadline).toBe(now + 86400000);
  });
  it("makes cancellation free beyond 24 hours", () => {
    expect(cancellationTerms(now + DAY_MS + 1, now).feeCents).toBe(0);
  });
  it("retains the 20 euro deposit on a same-day withdrawal without also charging 25 euros", () => {
    expect(cancellationTerms(now + 3600000, now, 2000)).toMatchObject({
      feeCents: 0,
      retainedDepositCents: 2000,
    });
  });
  it("allows online rescheduling only at least 24 hours before", () => {
    expect(canReschedule(now + DAY_MS, now)).toBe(true);
    expect(canReschedule(now + DAY_MS - 1, now)).toBe(false);
  });
});
