import { describe, expect, it } from "vitest";
import { homeSectors, sectorForCode } from "./home-sectors";
import { homeZones, zoneSlug } from "./seo-local";
import { bookingSchema } from "./booking-schema";

describe("secteurs à domicile", () => {
  it("compte 8 secteurs", () => expect(homeSectors).toHaveLength(8));
  it("place chaque commune desservie dans un seul secteur", () => {
    for (const z of homeZones) expect(homeSectors.filter((s) => s.codes.includes(z.code))).toHaveLength(1);
  });
  it("redirige Halle (1500) vers le secteur Sud-Ouest", () => {
    expect(sectorForCode("1500")?.slug).toBe("sud-ouest-halle");
    expect(zoneSlug({ code: "1500", name: "Halle" })).toBe("halle-1500");
  });
  it("redirige Jette (1090) vers Bruxelles Nord-Ouest", () => expect(sectorForCode("1090")?.slug).toBe("bruxelles-nord-ouest"));
});

const base = { acceptTerms: true, practitioner: "peggy", reasons: ["autre"], reasonOther: "contrôle", date: "2030-01-10", start: 1, firstName: "A", lastName: "B", birthDate: "1976-10-13", phone: "0476794309", email: "a@b.be" };

describe("formulaire de rendez-vous", () => {
  it("au cabinet, l'adresse est obligatoire avant réservation", () => expect(bookingSchema.safeParse({ ...base, location: "cabinet" }).success).toBe(false));
  it("au cabinet avec adresse complète, c'est accepté", () => expect(bookingSchema.safeParse({ ...base, location: "cabinet",street:"Rue 12",postalCode:"1860",city:"Meise" }).success).toBe(true));
  it("à domicile, l'adresse est obligatoire", () => expect(bookingSchema.safeParse({ ...base, location: "domicile" }).success).toBe(false));
  it("à domicile avec adresse complète, c'est accepté", () => expect(bookingSchema.safeParse({ ...base, location: "domicile", street: "Rue 1", postalCode: "1860", city: "Meise" }).success).toBe(true));
  it("la date de naissance reste obligatoire", () => expect(bookingSchema.safeParse({ ...base, location: "cabinet", birthDate: "" }).success).toBe(false));
  it("refuse 1000 à domicile", () => expect(bookingSchema.safeParse({ ...base, location: "domicile", street: "Rue 1", postalCode: "1000", city: "Bruxelles" }).success).toBe(false));
});
