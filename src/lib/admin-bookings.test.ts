import { describe, expect, it } from "vitest";
import { adminCategories, postalCodeOf } from "./admin-bookings";

describe("admin bookings", () => {
  it("classes a paid, cancelled and moved booking", () => {
    expect(adminCategories({ status: "cancelled", deposit_paid_cents: 2000, reschedule_count: 1 })).toEqual([
      "paid",
      "cancelled",
      "modified",
    ]);
  });
  it("plain confirmed booking has no category", () => {
    expect(adminCategories({ status: "confirmed", deposit_paid_cents: 0, reschedule_count: 0 })).toEqual([]);
  });
  it("reads the postal code from the address", () => {
    expect(postalCodeOf("Rue de la Paix 12, 1860 Meise")).toBe("1860");
  });
});
