import { describe, expect, it } from "vitest";
import { classifyAccountingRows, isAccountingExcludedMarker, isCalendarHolidayLabel, nonPatientReason, normalizeIdentity, sameAccountingPatient, isRetainedCare } from "./accounting-review";
import { defaultAccount } from "./accounting";
import { buildAccountingHighlights, combinePeriodImportEntries, summarizeByPractitioner, sumAccountingPeriod } from "./accounting-dashboard";
import { monthlyStatements } from "./accounting-statements";
import { parseTimeTreeCsv } from "./timetree-import";
const base = { id: "a", starts_at: "2026-10-15T09:00:00+02:00", last_name: "Martin", first_name: "Gabriela", practitioner: "Peggy", status: "confirmed" };
describe("nettoyage hors facturation", () => {
  it.each(["Indisponibilité", "Off", "Off - Stop", "LUCIE OFF", "OFF PEGGY", "off à partir de 14h", "Annulé", "Annule", "Réunion", "DoctorAnytime", "ÔCDP AGENDA", "teteauxpieds", "Facturation de test", "Test", "La Toussaint", "L'Armistice", "Halloween", "Heure d'hiver", "Courses personnelles"])("exclut %s", title => {
    expect(classifyAccountingRows([{ ...base, title }])["a"]?.validation).toBe("Exclu");
  });
  it.each([
    "L Assomption", "Assomption", "La fête nationale", "Fete Des Peres", "Fête des pères",
    "Fete Des Meres", "Fête des mères", "Pentecôte", "Pentecote", "Le lundi de Pentecôte",
    "L Ascension", "Jour après l ascension", "La fête du Travail", "La Toussaint",
    "L Armistice", "Halloween", "Heure d hiver", "Heure d été", "Noël", "La veille de Noël",
    "Le lendemain de Noël", "Nouvel an", "Jour de l an", "Pâques", "Le lundi de Pâques",
    "Vendredi saint", "Epiphanie", "Saint Nicolas", "Le jour de la Saint Valentin", "la Saint Sylvestre",
  ])("reconnaît et exclut le jour férié ou repère calendaire %s", label => {
    expect(isCalendarHolidayLabel(label)).toBe(true);
    expect(classifyAccountingRows([{ ...base, title: label }])["a"]?.validation).toBe("Exclu");
  });
  it.each(["Detierre Noelle", "DE SAINT GHYSLAIN Denis", "PEETERS Nicole", "DUPONT Noël"])("ne bloque pas le vrai patient %s", realName => {
    expect(isCalendarHolidayLabel(realName)).toBe(false);
  });
  it("exclut un Off dans le commentaire", () => expect(classifyAccountingRows([{ ...base, comments: "LUCIE OFF" }])["a"]?.validation).toBe("Exclu"));
  it("ne compte jamais une rafale d’Off", () => {
    const rows = parseTimeTreeCsv("Date;Heure;Praticienne;Nom;Prenom;Commentaires\n" + Array.from({ length: 20 }, () => "2026-10-15;09:00;Peggy;;;OFF PEGGY").join("\n"));
    expect(rows.filter(r => r.validationStatus === "OK")).toHaveLength(0);
    expect(rows).toHaveLength(1);
  });
  it("conserve un vrai patient DoctorAnytime", () => expect(classifyAccountingRows([{ ...base, comments: "RDV DoctorAnytime avec Peggy" }])["a"]?.validation).toBe("OK"));
  it.each([
    { last_name: "Testa", first_name: "Maria", comments: "" },
    { last_name: "Testelmans", first_name: "Jean", comments: "" },
    { last_name: "Testaert", first_name: "Luc", comments: "" },
    { last_name: "Testa", first_name: "", comments: "" },
    { last_name: "Dupont", first_name: "Marie", comments: "Test au monofilament réalisé" },
    { last_name: "Testaert", first_name: "Anne", comments: "test de sensibilité plantaire normal" },
  ])("ne marque jamais Exclu un vrai patient ou commentaire clinique commençant par Test ($last_name $first_name)", ({ last_name, first_name, comments }) => {
    expect(nonPatientReason(`${last_name} ${first_name}`.trim(), comments)).toBeNull();
    expect(classifyAccountingRows([{ ...base, last_name, first_name, comments }])["a"]?.validation).toBe("OK");
  });
  it("conserve les vrais patients Test... et les notes cliniques contenant test dans l’import TimeTree", () => {
    const csv = [
      "Date;Heure;Praticienne;Nom;Prenom;Adresse;Commentaires",
      "2026-10-15;09:00;Peggy;Testa;Maria;Cabinet;Soin complet",
      "2026-10-15;10:00;Lucie;Testelmans;Jean;Cabinet;Test au monofilament normal",
      "2026-10-15;11:00;Peggy;Testaert;Luc;Cabinet;Controle ongles",
      "2026-10-15;12:00;Peggy;Dupont;Marie;Cabinet;test glycémie ok",
    ].join("\n");
    const rows = parseTimeTreeCsv(csv);
    expect(rows).toHaveLength(4);
    expect(rows.every(r => r.validationStatus === "OK")).toBe(true);
  });
  it.each([
    ["Lucie off", "Lucie off"],
    ["Peggy Off", "Peggy - Off"],
    ["OFF PEGGY", "⛔️ - OFF - PEGGY"],
    ["Off Stop", "Off - Stop"],
    ["Peggy off à partir de 13h", "Peggy off à partir de 13h00 jusqu'à 19h00"],
    ["Peggy Indisponible à partir de h", "Peggy Indisponible à partir de 13h00 jusqu'à 19h00"],
    ["Indisponibilité", "Indisponibilité"],
    ["LUCIE PEGGY SOPHIE Réunion", "Réunion appli Espace Équipe"],
    ["OCDP Réunion Peggy Lucie", ""],
    ["OFF Pegi", "Pegi OFF"],
    ["SO OFF", "⛔️ - SO - OFF"],
    ["Peggy congés du au juillet", "Peggy congés"],
    ["Peggy Facturation", "Peggy - Facturation"],
    ["Facturation", ""],
  ])("exclut strictement de Ma compta la ligne Off/Indisponibilité/Réunion %s", (label, comments) => {
    expect(isAccountingExcludedMarker(label, comments)).toBe(true);
    expect(nonPatientReason(label, comments)).not.toBeNull();
  });
  it.each([
    ["Testa Maria", ""],
    ["Testelmans Jan", "Test au monofilament normal"],
    ["Testaert Luc", "Soin de pédicurie médicale"],
    ["Dupont Marie", "Demande une facturation par e-mail"],
    ["Lincz Teste Julie", ""],
  ])("ne masque jamais le vrai patient %s dans Ma compta", (label, comments) => {
    expect(isAccountingExcludedMarker(label, comments)).toBe(false);
    expect(nonPatientReason(label, comments)).toBeNull();
  });
  it("exclut les lignes Off/Indisponible/Réunion des totaux, récaps, relevés mensuels et imports Ma compta", () => {
    const patient = { id: "p1", starts_at: "2026-11-25T10:00:00+01:00", practitioner: "Lucie", location: "cabinet", status: "confirmed", last_name: "Testa", first_name: "Maria", access_notes: "Test sensibilité OK" };
    const lucieOff = { id: "off1", starts_at: "2026-11-25T09:00:00+01:00", practitioner: "Lucie", location: "cabinet", status: "confirmed", last_name: "Lucie", first_name: "off", access_notes: "Lucie off" };
    const peggyIndispo = { id: "off2", starts_at: "2026-11-28T10:00:00+01:00", practitioner: "Peggy", location: "cabinet", status: "confirmed", last_name: "Peggy", first_name: "Indisponible", access_notes: "Peggy Indisponible à partir de 13h" };
    const reunion = { id: "off3", starts_at: "2026-11-28T14:00:00+01:00", practitioner: "Peggy", location: "cabinet", status: "confirmed", last_name: "LUCIE PEGGY SOPHIE", first_name: "Réunion", access_notes: "Réunion équipe" };
    const acc = { ...defaultAccount("cabinet", patient.starts_at), performed: true, validation_status: "OK" as const };
    const accounts = { p1: acc, off1: acc, off2: acc, off3: acc };
    const rows = [patient, lucieOff, peggyIndispo, reunion];
    expect(sumAccountingPeriod(rows, accounts, "2026-11-01", "2026-11-30")).toBe(5000);
    expect(buildAccountingHighlights(rows, accounts, "2026-11-28").find(h => h.id === "month")?.amountCents).toBe(5000);
    expect(summarizeByPractitioner(rows, accounts, defaultAccount)).toEqual([
      expect.objectContaining({ practitioner: "Lucie", performedCount: 1, totalCount: 1, totalCents: 5000 }),
    ]);
    expect(monthlyStatements(rows, accounts)).toEqual([
      expect.objectContaining({ month: "2026-11", practitioner: "Lucie", count: 1, gross: 5000 }),
    ]);
    const combined = combinePeriodImportEntries(rows, [
      { calendarEventId: "g-off", practitioner: "Peggy", starts_at: "2026-11-26T09:00:00+01:00", ends_at: "2026-11-26T18:00:00+01:00", last_name: "Peggy", first_name: "Off", birth_date: null, location: "cabinet", address: "", phone: "", email: "", title: "OFF PEGGY", amount_cents: 5000, comments: "OFF PEGGY" },
    ], Date.parse("2026-12-01T10:00:00Z"));
    expect(combined.map(c => c.key)).toEqual(["b:p1"]);
  });
});
describe("identités et doublons conservateurs", () => {
  it("retire les titres, préfixes et accents", () => expect(normalizeIdentity("Ok Med Dr Mr Mme Mad P ch h Stéphanie VAN BUYTEN")).toEqual(["buyten", "stephanie", "van"]));
  it("compare les mots dans les deux ordres", () => expect(sameAccountingPatient(base, { ...base, last_name: "Gabriela", first_name: "Martin" })).toBe(true));
  it("rapproche Gabriela et Gabriella", () => expect(sameAccountingPatient(base, { ...base, first_name: "Gabriella" })).toBe(true));
  it("rapproche VANBUYTE N Stéphanie et Stephanie Van Buyten", () => expect(sameAccountingPatient({ ...base, last_name: "VANBUYTE N", first_name: "Stéphanie" }, { ...base, last_name: "Stephanie", first_name: "Van Buyten" })).toBe(true));
  it("ne rapproche pas deux naissances connues différentes", () => expect(sameAccountingPatient({ ...base, birth_date: "1950-01-01" }, { ...base, birth_date: "1960-01-01" })).toBe(false));
  it("privilégie la fiche complète malgré un décalage d’été de deux heures", () => {
    const rows = [ { ...base, id: "raw", comments: "Martin Gabriela / Phone: 0123456789 / Email: patient@example.test", practitioner: "Sophie" }, { ...base, id: "full", starts_at: "2026-10-15T11:00:00+02:00", address: "Meise" } ];
    const result = classifyAccountingRows(rows);
    expect(result["raw"]?.validation).toBe("Doublon"); expect(result["full"]?.validation).toBe("OK"); expect(rows[1]?.practitioner).toBe("Peggy");
  });
  it("garde la seule trace brute d’une journée", () => expect(classifyAccountingRows([{ ...base, comments: "/ Phone: 0123456789 / Email: pat@example.be" }])["a"]?.validation).toBe("OK"));
  it("retient une seule ligne par journée, même à des horaires différents", () => {
    const result = classifyAccountingRows([base, { ...base, id: "b", first_name: "Gabriella", starts_at: "2026-10-15T14:00:00+02:00" }]);
    expect(Object.values(result).filter(r => r.validation === "OK")).toHaveLength(1); expect(result["b"]?.validation).toBe("Doublon");
  });
  it("conserve les soins de deux journées différentes", () => expect(Object.values(classifyAccountingRows([base, { ...base, id: "b", starts_at: "2026-10-16T09:00:00+02:00" }])).filter(r => r.validation === "OK")).toHaveLength(2));
  it.each(["À vérifier", "Doublon", "Exclu"])("ne compte pas le statut %s même avec réalisé", status => expect(isRetainedCare({ performed: true, validation_status: status })).toBe(false));
});
describe("CSV cassés", () => {
  it("recoud une adresse non protégée avec la fin des colonnes", () => {
    const rows = parseTimeTreeCsv("Date;Heure;Praticienne;Nom;Prenom;Adresse;Commentaires\n2026-10-15;09:00;Peggy;Martin;Marie;Rue du Pied 10\n1860 Meise;Soin complet\n2026-10-16;10:00;Lucie;Dubois;Anne;Cabinet;Soin");
    expect(rows).toHaveLength(2); expect(rows[0]?.address).toContain("1860 Meise"); expect(rows[0]?.comments).toBe("Soin complet"); expect(rows[1]?.lastName).toBe("Dubois");
  });
  it("préserve les retours à la ligne entre guillemets", () => {
    const rows = parseTimeTreeCsv('Date;Heure;Praticienne;Nom;Prenom;Adresse;Commentaires\n2026-10-15;09:00;Peggy;Martin;Marie;Cabinet;"Note première ligne\nSuite de note"');
    expect(rows).toHaveLength(1); expect(rows[0]?.comments).toContain("\nSuite de note");
  });
});
describe("relevés historiques indépendants", () => {
  it.each([
    ["2026-10-31T23:00:00+01:00", "cabinet", 4000], ["2026-10-31T23:00:00+01:00", "domicile", 5000],
    ["2026-11-01T00:00:00+01:00", "cabinet", 5000], ["2026-11-01T00:00:00+01:00", "domicile", 6000],
    ["2025-09-01", "cabinet", 4000],
  ])("applique le tarif daté %s %s", (date, location, amount) => expect(defaultAccount(String(location), String(date)).amount_cents).toBe(amount));
  it("sépare les mois, conserve Peggy/Lucie et exclut Sophie de leurs commissions", () => {
    const rows = [base, { ...base, id: "l", practitioner: "Lucie" }, { ...base, id: "s", practitioner: "Sophie" }, { ...base, id: "n", starts_at: "2026-11-15T09:00:00+01:00" }];
    const account = { ...defaultAccount("cabinet", base.starts_at), performed: true, validation_status: "OK" as const };
    const result = monthlyStatements(rows, { a: account, l: { ...account, amount_cents: 5000 }, s: { ...account, amount_cents: 9000 }, n: { ...account, amount_cents: 6000 } });
    expect(result.find(r => r.month === "2026-10" && r.practitioner === "Peggy")).toMatchObject({ count: 1, gross: 4000, commission: 800 });
    expect(result.find(r => r.month === "2026-10" && r.practitioner === "Lucie")).toMatchObject({ count: 1, gross: 5000, commission: 1000 });
    expect(result.find(r => r.month === "2026-11" && r.practitioner === "Peggy")).toMatchObject({ count: 1, gross: 6000, commission: 1200 });
  });
  it("recalcule un montant négocié, un taux et une commission fixe", () => {
    const account = { ...defaultAccount("cabinet"), performed: true, amount_cents: 7500, commission_percent: 15 };
    expect(monthlyStatements([base], { a: account })[0]).toMatchObject({ gross: 7500, commission: 1125, net: 6375 });
    expect(monthlyStatements([base], { a: { ...account, charge_mode: "fixed", rent_cents: 700 } })[0]?.commission).toBe(700);
  });
});