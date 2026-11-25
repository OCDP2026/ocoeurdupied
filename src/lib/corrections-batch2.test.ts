import { describe, expect, it } from "vitest";
import { missingBookingFields } from "./booking-schema";
import { shortSectorLabel } from "./home-sectors";

describe("Corrections prise de rendez-vous & zones", () => {
  it("indique précisément chaque champ obligatoire manquant avant validation", () => {
    const missing = missingBookingFields({
      firstName: "",
      lastName: "Dupont",
      phone: "123",
      email: "invalide",
      birthDate: "",
      location: "domicile",
      street: "Rue sans numero",
      postalCode: "1070",
      city: "Anderlecht",
      reasons: [],
      reasonOther: "",
      acceptTerms: false,
      date: "2026-12-01",
      start: Date.parse("2026-12-01T09:00:00Z"),
      practitioner: "peggy",
    });
    expect(missing).toContain("Prénom");
    expect(missing).toContain("Téléphone (numéro valide)");
    expect(missing).toContain("Adresse e-mail valide");
    expect(missing).toContain("Date de naissance");
    expect(missing).toContain("Adresse complète à domicile (rue, numéro, code postal et commune)");
    expect(missing).toContain("Motif du soin");
    expect(missing).toContain("Acceptation du Règlement du cabinet & CGV");
    expect(missing).not.toContain("Nom");
  });

  it("accepte un formulaire complet avec Consultation générale cochée par défaut", () => {
    const missing = missingBookingFields({
      firstName: "Marie",
      lastName: "Dupont",
      phone: "0476 79 43 09",
      email: "marie@example.be",
      birthDate: "1982-03-15",
      location: "cabinet",
      street: "",
      postalCode: "",
      city: "",
      reasons: ["generale"],
      reasonOther: "",
      acceptTerms: true,
      date: "2026-12-01",
      start: Date.parse("2026-12-01T09:00:00Z"),
      practitioner: "lucie",
    });
    expect(missing).toEqual([]);
  });

  it("affiche la zone correspondante à côté du code postal", () => {
    expect(shortSectorLabel("1070")).toBe("Zone Z6 · Bruxelles Sud");
    expect(shortSectorLabel("1860")).toBe("Zone Z2 · Meise et Grimbergen");
    expect(shortSectorLabel("9999")).toBeNull();
  });
});