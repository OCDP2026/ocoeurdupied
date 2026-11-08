import { describe, expect, it } from "vitest";
import { isPhoneOnlyPostalCode } from "@/lib/postal-zones";

describe("codes postaux de réservation en ligne", () => {
  it("refuse 1000 et 1210", () => {
    expect(isPhoneOnlyPostalCode("1000")).toBe(true);
    expect(isPhoneOnlyPostalCode("1210")).toBe(true);
  });
  it("accepte 1030, 1800 (Peutie) et 3080", () => {
    expect(isPhoneOnlyPostalCode("1030")).toBe(false);
    expect(isPhoneOnlyPostalCode("1800")).toBe(false);
    expect(isPhoneOnlyPostalCode("3080")).toBe(false);
  });
  it("refuse un code hors liste comme 3000 (Louvain)", () => {
    expect(isPhoneOnlyPostalCode("3000")).toBe(true);
  });
});
