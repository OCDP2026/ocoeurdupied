import { describe, expect, it } from "vitest";
import { isPhoneOnlyPostalCode } from "@/lib/postal-zones";

describe("codes postaux réservés au téléphone", () => {
  it("refuse 1000 et 1210", () => {
    expect(isPhoneOnlyPostalCode("1000")).toBe(true);
    expect(isPhoneOnlyPostalCode("1210")).toBe(true);
  });
  it("accepte 1030", () => {
    expect(isPhoneOnlyPostalCode("1030")).toBe(false);
  });
});
