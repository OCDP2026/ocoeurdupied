import { describe, expect, it } from "vitest";
import { referralOptions, referralChoice, TEAM_DEFAULT_REFERRAL } from "@/lib/booking-rules";

describe("référence patient", () => {
  it("propose la liste demandée, avec Autre", () => {
    for (const o of ["Doctoranytime", "Google", "Infirmier", "Médecin", "Bouche-à-oreille", "Carte de visite", "Autre"]) expect(referralOptions).toContain(o);
  });
  it("l'équipe encode Doctoranytime par défaut", () => expect(TEAM_DEFAULT_REFERRAL).toBe("Doctoranytime"));
  it("ignore les anciennes valeurs inconnues", () => expect(referralChoice("Équipe")).toBe(""));
});
