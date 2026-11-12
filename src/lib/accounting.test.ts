import { expect, it } from "vitest";
import { chargeCents, defaultAccount, csvCell } from "./accounting";
it("defaults cabinet care to 50 euros", () => expect(defaultAccount("cabinet").amount_cents).toBe(5000));
it("defaults home care to 60 euros", () => expect(defaultAccount("domicile").amount_cents).toBe(6000));
it("applies 20 percent by default", () => expect(chargeCents(defaultAccount("cabinet"))).toBe(1000));
it("allows an individual commission percentage", () => expect(chargeCents({ ...defaultAccount("domicile"), commission_percent: 15 })).toBe(900));
it("uses fixed rent instead of commission", () => expect(chargeCents({ ...defaultAccount("cabinet"), charge_mode: "fixed", rent_cents: 700 })).toBe(700));
it("allows manual care amounts", () => expect(chargeCents({ ...defaultAccount("cabinet"), amount_cents: 7500 })).toBe(1500));
it("neutralizes spreadsheet formulas", () => expect(csvCell("=1+1")).toBe('"\'=1+1"'));