import { describe, expect, it } from "vitest";
import { giftOrderSchema, giftOrderReference } from "./gift-order.functions";
import { TEMPLATES } from "./email-templates/registry";

describe("commande de bon cadeau", () => {
  it("accepte une commande valide, bénéficiaire facultatif", () => {
    const r = giftOrderSchema.parse({ offer: "dom-3", buyer: "Julie Test", email: "julie@exemple.be", phone: "0470 00 00 00" });
    expect(r.beneficiary).toBe("");
  });
  it("refuse formule inconnue, e-mail ou téléphone invalides, et le champ piège rempli", () => {
    expect(() => giftOrderSchema.parse({ offer: "x", buyer: "Ab", email: "a@b.be", phone: "0470000000" })).toThrow();
    expect(() => giftOrderSchema.parse({ offer: "cab-1", buyer: "Ab", email: "pas-un-email", phone: "0470000000" })).toThrow();
    expect(() => giftOrderSchema.parse({ offer: "cab-1", buyer: "Ab", email: "a@b.be", phone: "123" })).toThrow();
    expect(() => giftOrderSchema.parse({ offer: "cab-1", buyer: "Ab", email: "a@b.be", phone: "0470000000", website: "spam" })).toThrow();
  });
  it("envoie l'avis équipe à info.ocdp@gmail.com et a un modèle client", () => {
    expect(TEMPLATES["gift-order-notice"]?.to).toBe("info.ocdp@gmail.com");
    expect(TEMPLATES["gift-order-confirmation"]).toBeTruthy();
    expect(giftOrderReference(new Date("2026-12-17T10:00:00Z"))).toMatch(/^CMD-20261217-[A-Z0-9]{4}$/);
  });
});
