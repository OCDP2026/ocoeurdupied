import { describe, expect, it } from "vitest";
import { bookingBuffer, careDuration, computeSlots, eventBlocks, ONLINE_CONFIRMATION_READY, patientPractitioners, practitioners } from "@/lib/booking-rules";
import { bookingSchema } from "@/lib/booking-schema";

const valid = { practitioner: "lucie", location: "cabinet", reasons: ["generale"], date: "2026-11-02", start: 1793606400000, firstName: "Test", lastName: "Patient", birthDate: "1980-01-01", address: "Rue Test 10, Meise", phone: "0476000000", email: "test@example.com", referral: "Recherche Google" };
describe("Conditions de réservation", () => {
  it("requires a valid patient email", () => {
    expect(bookingSchema.safeParse(valid).success).toBe(true);
    for (const email of ["", "invalide", undefined]) expect(bookingSchema.safeParse({ ...valid, email }).success).toBe(false);
  });
  it.each(["firstName", "lastName", "birthDate", "address", "phone"])("requires %s", (field) => {
    expect(bookingSchema.safeParse({ ...valid, [field]: "" }).success).toBe(false);
  });
  it("accepts several reasons without extending the 45-minute care", () => {
    expect(bookingSchema.safeParse({ ...valid, reasons: ["incarne", "diabete", "mycoses"] }).success).toBe(true);
    expect(careDuration(["incarne", "diabete", "mycoses"])).toBe(45);
    expect(careDuration()).toBe(45);
  });
  it("requires a brief description for Other", () => {
    expect(bookingSchema.safeParse({ ...valid, reasons: ["autre"], reasonOther: "" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...valid, reasons: ["autre"], reasonOther: "Douleur au talon" }).success).toBe(true);
    expect(bookingSchema.safeParse({ ...valid, reasons: [] }).success).toBe(false);
  });
  it("excludes Sophie from patient bookings but preserves her agenda identity", () => {
    expect(patientPractitioners.map((p) => p.id)).toEqual(["lucie", "peggy"]);
    expect(bookingSchema.safeParse({ ...valid, practitioner: "sophie" }).success).toBe(false);
    expect(practitioners.find((p) => p.id === "sophie")?.bookingColorId).toBe("7");
    expect(eventBlocks("7", "sophie")).toBe(true);
  });
  it("leaves 15 minutes between cabinet appointments", () => {
    const m = 60000;
    const slots = computeSlots(9 * 60 * m, 18 * 60 * m, 45, [{ start: 10 * 60 * m, end: (10 * 60 + 45) * m }], 0, bookingBuffer("cabinet"));
    expect(bookingBuffer("cabinet")).toBe(15);
    expect(slots).toContain(11 * 60 * m);
    expect(slots).not.toContain((10 * 60 + 45) * m);
    expect(slots).toContain(9 * 60 * m);
    expect(slots).not.toContain((9 * 60 + 15) * m);
  });
  it("reserves the conservative 40-minute home travel allowance", () => {
    const m = 60000;
    const slots = computeSlots(9 * 60 * m, 18 * 60 * m, 45, [{ start: 10 * 60 * m, end: (10 * 60 + 45) * m }], 0, bookingBuffer("domicile"));
    expect(bookingBuffer("domicile")).toBe(40);
    expect(slots).not.toContain((11 * 60 + 15) * m);
    expect(slots).toContain((11 * 60 + 25) * m);
    expect(slots).toContain((11 * 60 + 30) * m);
    expect(slots).not.toContain(9 * 60 * m);
  });
  it("pauses confirmation until the source agenda can be trusted", () => {
    expect(ONLINE_CONFIRMATION_READY).toBe(false);
  });
});