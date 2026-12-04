import { expect, it } from "vitest";
import { chargeCents, defaultAccount, csvCell, netPractitionerCents } from "./accounting";
import { monthlyStatements } from "./accounting-statements";
import { summarizeByPractitioner } from "./accounting-dashboard";
it("defaults cabinet care to 50 euros", () => expect(defaultAccount("cabinet").amount_cents).toBe(5000));
it("defaults home care to 60 euros", () => expect(defaultAccount("domicile").amount_cents).toBe(6000));
it("applies 20 percent by default", () => expect(chargeCents(defaultAccount("cabinet"))).toBe(1000));
it("allows an individual commission percentage", () => expect(chargeCents({ ...defaultAccount("domicile"), commission_percent: 15 })).toBe(900));
it("uses fixed rent instead of commission", () => expect(chargeCents({ ...defaultAccount("cabinet"), charge_mode: "fixed", rent_cents: 700 })).toBe(700));
it("allows manual care amounts", () => expect(chargeCents({ ...defaultAccount("cabinet"), amount_cents: 7500 })).toBe(1500));
it("neutralizes spreadsheet formulas", () => expect(csvCell("=1+1")).toBe('"\'=1+1"'));
it("applies -80% on Part OCDP when collected by Sophie while keeping practitioner net at 80%", () => {
  const care = { ...defaultAccount("domicile", "2026-06-15T10:00:00+02:00"), performed: true, collected_by_sophie: true };
  expect(care.amount_cents).toBe(5000);
  expect(chargeCents(care)).toBe(-4000);
  expect(netPractitionerCents(care)).toBe(4000);
});
it("balances mixed practitioner-collected (+20%) and Sophie-collected (-80%) cares in monthly statements and recap", () => {
  const bookings = [
    { id: "c1", starts_at: "2026-06-05T09:00:00+02:00", practitioner: "Peggy", location: "domicile", status: "confirmed" },
    { id: "c2", starts_at: "2026-06-12T09:00:00+02:00", practitioner: "Peggy", location: "domicile", status: "confirmed" },
  ];
  const accounts = {
    c1: { ...defaultAccount("domicile", "2026-06-05"), performed: true, collected_by_sophie: false },
    c2: { ...defaultAccount("domicile", "2026-06-12"), performed: true, collected_by_sophie: true },
  };
  expect(monthlyStatements(bookings, accounts)[0]).toMatchObject({ month: "2026-06", practitioner: "Peggy", count: 2, gross: 10000, commission: -3000, net: 8000 });
  expect(summarizeByPractitioner(bookings, accounts, defaultAccount)[0]).toMatchObject({ practitioner: "Peggy", performedCount: 2, totalCents: 10000, chargeCents: -3000, netCents: 8000 });
});