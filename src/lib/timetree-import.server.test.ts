import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { newPatient, newVisit, type Patient } from "./anamnesis/model";
import { mergeTimeTreeDossier } from "./timetree-import.server";

describe("mergeTimeTreeDossier", () => {
  it("conserve les coordonnées protégées existantes et place les photos en Avant/Après et Pied gauche/droit", async () => {
    const existingDossier: Patient = {
      ...newPatient(),
      id: "booking-sonia",
      nom: "JOSSE",
      prenom: "Sonia",
      naissance: "1971-07-03",
      adresse: "Kleinewinkellaan 32a",
      tel: "0475370751",
      email: "sonia@peytier.be",
      visits: [{ ...newVisit(), id: "booking-sonia", date: "2026-12-05", praticienne: "Lucie", lieu: "Domicile" }],
    };
    let writtenDossier: Patient | null = null;
    const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
      if (name === "read_clinical_dossier") {
        return { data: { record: { dossier: existingDossier, version: 7 } }, error: null };
      }
      if (name === "write_clinical_dossier") {
        writtenDossier = args["_dossier"] as Patient;
        return { data: 8, error: null };
      }
      return { data: null, error: null };
    });
    const client = { rpc } as unknown as SupabaseClient;

    const res = await mergeTimeTreeDossier(client, {
      bookingId: "booking-sonia",
      lastName: "JOSSE",
      firstName: "Sonia",
      birthDate: "1971-07-03",
      address: "Ô Coeur du Pied",
      phone: "",
      email: "",
      location: "domicile",
      date: "2026-12-05",
      startsAtIso: "2026-12-05T12:00:00.000Z",
      practitioner: "Lucie",
      actorName: "Sophie",
      comments: "",
      status: "confirmed",
      referral: "Import TimeTree",
      photoStage: "avant",
      photoSide: "gauche",
      photos: [
        { id: "p1", data: "", storagePath: "booking-sonia/p1.jpg", takenAt: "2026-12-05T12:04:00.000Z", title: "Photo 1", source: "timetree" },
        { id: "p2", data: "", storagePath: "booking-sonia/p2.jpg", takenAt: "2026-12-05T12:04:00.000Z", title: "Photo 2", source: "timetree" },
      ],
      fallbackLinks: [],
    });

    expect(res).toEqual({ ok: true, photosAdded: 2, linksAdded: 0 });
    expect(writtenDossier).not.toBeNull();
    const saved = writtenDossier!;
    expect(saved.email).toBe("sonia@peytier.be");
    expect(saved.tel).toBe("0475370751");
    expect(saved.adresse).toBe("Kleinewinkellaan 32a");
    expect(saved.visits[0]?.photosAvant).toHaveLength(2);
    expect(saved.visits[0]?.photosAvant.map((p) => p.slot)).toEqual([0, 1]);
    expect(saved.visits[0]?.photosAvant[0]?.takenAt).toBe("2026-12-05T12:04:00.000Z");
    expect(saved.visits[0]?.photoConsent?.granted).toBe(true);
  });
});