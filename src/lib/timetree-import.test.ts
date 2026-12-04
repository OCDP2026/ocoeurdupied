import { describe, expect, it } from "vitest";
import {
  extractUrlsFromText,
  isAllowedPhotoUrl,
  matchLocalPhotosToRows,
  parseTimeTreeCsv,
} from "./timetree-import";

describe("TimeTree CSV import rules", () => {
  it("maps standard TimeTree colors to Lucie, Peggy and Sophie and accepts empty optional fields", () => {
    const csv = [
      "Date;Heure;Praticienne;Statut;Couleur_TimeTree;Nom;Prenom;Date_naissance;Adresse;Commentaires;Fichiers_photos",
      "12/03/2025;09h00;;;Mauve;Dupont;Marie;;Rue de la Loi 10, 1000 Bruxelles;Soin complet;",
      "12/03/2025;09:00;;;Jaune;Martin;Jean;14.05.1960;;Cabinet;",
      "2025-03-13;14:30;;;Bleu;Peeters;Anne;;;;https://attachments.timetreeapp.com/a.jpg;https://attachments.timetreeapp.com/b.png",
    ].join("\n");

    const rows = parseTimeTreeCsv(csv);
    expect(rows).toHaveLength(3);

    expect(rows[0]!.practitioner).toBe("Lucie");
    expect(rows[0]!.location).toBe("domicile");
    expect(rows[0]?.amountCents).toBe(5000);
    expect(rows[0]!.birthDate).toBeNull();
    expect(rows[0]!.status).toBe("confirmed");

    expect(rows[1]!.practitioner).toBe("Peggy");
    expect(rows[1]!.location).toBe("cabinet");
    expect(rows[1]?.amountCents).toBe(4000);
    expect(rows[1]!.birthDate).toBe("1960-05-14");

    expect(rows[2]!.practitioner).toBe("Sophie");
    expect(rows[2]!.address).toBe("");
    expect(rows[2]!.photoUrls).toEqual([
      "https://attachments.timetreeapp.com/a.jpg",
      "https://attachments.timetreeapp.com/b.png",
    ]);
  });

  it("parses multiple semicolon-separated TimeTree attachment URLs in a quoted CSV cell", () => {
    const csv = [
      "Date,Heure,Praticienne,Statut,Couleur_TimeTree,Nom,Prenom,Date_naissance,Adresse,Commentaires,Fichiers_photos",
      '2025-05-10,10:00,,Confirmé,Jaune,Janssens,Luc,,,"Ongle incarné","https://attachments.timetreeapp.com/p1.jpg; https://attachments.timetreeapp.com/p2.jpg"',
    ].join("\n");
    const rows = parseTimeTreeCsv(csv);
    expect(rows[0]!.photoUrls).toEqual([
      "https://attachments.timetreeapp.com/p1.jpg",
      "https://attachments.timetreeapp.com/p2.jpg",
    ]);
  });

  it("classifies Grey and Black TimeTree colors as Annulé / Lapin excluded from accounting", () => {
    const csv = [
      "Date;Heure;Praticienne;Statut;Couleur_TimeTree;Nom;Prenom;Date_naissance;Adresse;Commentaires;Fichiers_photos",
      "2025-04-02;11:00;Peggy;;Gris;Lambert;Paul;;;Annulé dernière minute;",
      "2025-04-03;15:00;Lucie;;Noir;Vandenberg;Claire;;;Lapin;",
    ].join("\n");
    const rows = parseTimeTreeCsv(csv);
    expect(rows[0]!.status).toBe("cancelled");
    expect(rows[0]!.statusLabel).toBe("Annulé / Lapin");
    expect(rows[0]!.amountCents).toBe(0);
    expect(rows[0]!.practitioner).toBe("Peggy");

    expect(rows[1]!.status).toBe("cancelled");
    expect(rows[1]!.statusLabel).toBe("Annulé / Lapin");
    expect(rows[1]!.amountCents).toBe(0);
    expect(rows[1]!.practitioner).toBe("Lucie");
  });

  it("detects practitioner name in Doctoranytime comments and flags À vérifier when missing", () => {
    const csv = [
      "Date;Heure;Praticienne;Statut;Couleur_TimeTree;Nom;Prenom;Date_naissance;Adresse;Commentaires;Fichiers_photos",
      "2025-07-18;10:30;;Confirmé;Vert;Dubois;Marc;;;RDV Doctoranytime avec Lucie;",
      "2025-07-19;14:00;;Confirmé;Orange;Leroy;Nina;;;RDV Doctoranytime premier soin;",
    ].join("\n");
    const rows = parseTimeTreeCsv(csv);
    expect(rows[0]!.practitioner).toBe("Lucie");
    expect(rows[0]!.referral).toBe("Doctoranytime");
    expect(rows[0]!.needsReview).toBe(false);

    expect(rows[1]!.practitioner).toBe("À vérifier");
    expect(rows[1]!.referral).toBe("Doctoranytime");
    expect(rows[1]!.needsReview).toBe(true);
  });

  it("matches local photos precisely by date, time and patient even when two practitioners work simultaneously", () => {
    const targets = [
      { key: "r1", date: "2025-06-10", startTime: "09:00", lastName: "Dupont", firstName: "Marie", photoFileNames: [] },
      { key: "r2", date: "2025-06-10", startTime: "09:00", lastName: "Martin", firstName: "Luc", photoFileNames: ["photo_martin.jpg"] },
      { key: "r3", date: "2025-06-10", startTime: "14:00", lastName: "Dupont", firstName: "Marie", photoFileNames: [] },
    ];
    const res = matchLocalPhotosToRows(
      [
        "2025-06-10_09h00_DUPONT-Marie_1.jpg",
        "2025-06-10_14h00_DUPONT-Marie_2.jpg",
        "photo_martin.jpg",
        "2025-06-10_16h00_INCONNU-Test.jpg",
      ],
      targets,
    );
    expect(res.matched.map((m) => [m.fileName, m.targetKey])).toEqual([
      ["2025-06-10_09h00_DUPONT-Marie_1.jpg", "r1"],
      ["2025-06-10_14h00_DUPONT-Marie_2.jpg", "r3"],
      ["photo_martin.jpg", "r2"],
    ]);
    expect(res.unmatched).toHaveLength(1);
    expect(res.unmatched[0]!.fileName).toBe("2025-06-10_16h00_INCONNU-Test.jpg");
  });

  it("fusionne une ligne Doctoranytime brute et sa fiche complète malgré l’inversion du nom", () => {
    const csv = [
      "Date;Heure;Praticienne;Statut;Couleur_TimeTree;Nom;Prenom;Date_naissance;Adresse;Commentaires;Titre;Fichiers_photos",
      "15/11/2026;09:00;;;Bleu;;;01/01/1900;;;BAKALLI meryem / Phone: 0476000000 / Email: meryem@example.be;",
      "15/11/2026;11:00;Peggy;;Jaune;Meryem;Bakalli;12/05/1978;Rue du Test 1, 1860 Meise;Soin complet;;",
    ].join("\n");
    const rows = parseTimeTreeCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      firstName: "Bakalli", lastName: "Meryem", birthDate: "1978-05-12",
      phone: "0476000000", email: "meryem@example.be", referral: "Doctoranytime",
    });
    expect(rows[0]?.startsAtIso).toContain("10:00:00.000Z");
  });

  it("validates public HTTPS photo URLs and extracts clickable URLs from text", () => {
    expect(isAllowedPhotoUrl("https://attachments.timetreeapp.com/abc/123.jpg")).toBe(true);
    expect(isAllowedPhotoUrl("http://attachments.timetreeapp.com/abc.jpg")).toBe(false);
    expect(isAllowedPhotoUrl("https://127.0.0.1/secret.jpg")).toBe(false);
    expect(isAllowedPhotoUrl("https://localhost/test.png")).toBe(false);
    expect(extractUrlsFromText("Photo : https://attachments.timetreeapp.com/x.jpg, voir aussi https://attachments.timetreeapp.com/y.png.")).toEqual([
      "https://attachments.timetreeapp.com/x.jpg",
      "https://attachments.timetreeapp.com/y.png",
    ]);
  });
});