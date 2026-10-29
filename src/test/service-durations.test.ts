import { describe, expect, it } from "vitest";
import { techniques } from "@/lib/site-content";

describe("Durées des prestations du document fourni", () => {
  it.each([
    ["au cabinet", "45 min"],
    ["à domicile", "45 min"],
    ["ongle incarné", "15 min en plus du soin de base"],
    ["affections cutanées complexes", "15 min en plus du soin de base"],
    ["patient diabétique", "15 min en plus du soin de base"],
    ["orthonyxie", "20 min en plus du soin de base"],
    ["pansements protecteurs", "10 min en plus du soin de base"],
    ["pied du sportif", "15 min en plus du soin de base"],
    ["pied de l’enfant", "15 min en plus du soin de base"],
  ])("preserves the duration of %s", (service, duration) => {
    expect(techniques.find((item) => item.title.includes(service))?.duration).toBe(duration);
  });
});