import { describe, expect, it } from "vitest";
import {
  appointmentDuration,
  careDuration,
  computeSlots,
  eventBlocks,
  ONLINE_CONFIRMATION_READY,
  patientPractitioners,
  practitioners,
} from "@/lib/booking-rules";
import { bookingSchema } from "@/lib/booking-schema";
import { citiesForPostalCode } from "@/lib/postal-codes";

const valid = {
  acceptTerms: true,
  practitioner: "lucie",
  location: "cabinet",
  reasons: ["generale"],
  date: "2026-11-02",
  start: 1793606400000,
  firstName: "Test",
  lastName: "Patient",
  birthDate: "1980-01-01",
  street: "Rue Test 10",
  postalCode: "1860",
  city: "Meise",
  phone: "0476000000",
  email: "test@example.com",
  referral: "Google",
};
describe("Conditions de réservation", () => {
  it("requires a valid patient email", () => {
    expect(bookingSchema.safeParse(valid).success).toBe(true);
    for (const email of ["", "invalide", undefined])
      expect(bookingSchema.safeParse({ ...valid, email }).success).toBe(false);
  });
  it.each(["firstName", "lastName", "birthDate", "street", "postalCode", "city", "phone"])(
    "requires %s",
    (field) => {
      expect(bookingSchema.safeParse({ ...valid, location: "domicile", [field]: "" }).success).toBe(false);
    },
  );
  it("accepts several reasons without extending the 45-minute care", () => {
    expect(
      bookingSchema.safeParse({ ...valid, reasons: ["incarne", "diabete", "mycoses"] }).success,
    ).toBe(true);
    expect(careDuration(["incarne", "diabete", "mycoses"])).toBe(45);
    expect(careDuration()).toBe(45);
  });
  it("requires a brief description for Other", () => {
    expect(bookingSchema.safeParse({ ...valid, reasons: ["autre"], reasonOther: "" }).success).toBe(
      false,
    );
    expect(
      bookingSchema.safeParse({ ...valid, reasons: ["autre"], reasonOther: "Douleur au talon" })
        .success,
    ).toBe(true);
    expect(bookingSchema.safeParse({ ...valid, reasons: [] }).success).toBe(false);
  });
  it("includes all three practitioners while preserving Sophie’s agenda identity", () => {
    expect(patientPractitioners.map((p) => p.id)).toEqual(["lucie", "peggy"]);
    expect(bookingSchema.safeParse({ ...valid, practitioner: "sophie" }).success).toBe(false);
    expect(practitioners.find((p) => p.id === "sophie")?.bookingColorId).toBe("7");
    expect(eventBlocks("7", "sophie")).toBe(true);
  });
  it("offers strict 1-hour cabinet blocks with no overlapping starts", () => {
    const m = 60000;
    const slots = computeSlots(9 * 60 * m, 18 * 60 * m, appointmentDuration("cabinet"), [], 0);
    expect(appointmentDuration("cabinet")).toBe(60);
    expect(slots.slice(0, 3)).toEqual([540 * m, 600 * m, 660 * m]);
    expect(slots).toHaveLength(9);
    expect(slots).not.toContain(545 * m);
    expect(computeSlots(540 * m, 780 * m, 60, [{ start: 600 * m, end: 660 * m }], 0)).toEqual([
      540 * m,
      660 * m,
      720 * m,
    ]);
  });
  it("reserves 90 minutes (1h30) between two home visits without overlapping starts", () => {
    const m = 60000;
    expect(appointmentDuration("domicile")).toBe(90);
    const slots = computeSlots(540 * m, 1080 * m, appointmentDuration("domicile"), [], 0);
    expect(slots).toEqual([540, 630, 720, 810, 900, 990].map((t) => t * m));
  });
  it("enables online confirmation on the verified professional calendar", () => {
    expect(ONLINE_CONFIRMATION_READY).toBe(true);
  });
  it("autocompletes Belgian towns while retaining all alternatives", () => {
    expect(citiesForPostalCode("1860")).toContain("Meise");
    expect(citiesForPostalCode("2970")).toContain("Schilde");
    expect(citiesForPostalCode("2970").length).toBeGreaterThan(1);
    expect(citiesForPostalCode("186")).toEqual([]);
    expect(bookingSchema.safeParse({ ...valid, location: "domicile", postalCode: "123" }).success).toBe(false);
  });
});
