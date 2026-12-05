// Original Care Compass field model; persistence is handled by authenticated server functions.
import { emptyFoot, type FootEvaluation } from "./podology";
export type Photo = { id: string; data: string; storagePath?: string; takenAt?: string; recordedAt?: string; title?: string; slot?: number; source?: "timetree" };
export type Medication = { name: string; start: string; reason: string };
export type Chirurgie = { id: string; label: string; annee: string };
export type Pathologie = { id: string; label: string; periode: "Antérieure" | "Actuelle"; date?: string; annee?: string };
export type ResponsiblePerson = { nom: string; prenom: string; lien: string; tel: string; email: string; destinatairePrincipal: boolean };
export type BilanZone = { items: string[]; details: string };
export type Bilan = Record<string, BilanZone>;
export type Visit = {
  photoConsent?: { granted: boolean; method: string; at: string; practitioner: string; recordedBy?: string; recordedAt?: string };
  schemaPodologique?: { markers: import('./photo-analysis').FootMarker[]; hidden: string[] };
  aiFields?: import('./photo-analysis').AiField[];
  aiWarnings?: string[];
  aiReport?: { text: string; validatedAt: string | null; photoKey: string };
  rdvDuration?: number;
  agendaEvent?: { practitioner: "Peggy" | "Lucie" | "Sophie"; id: string; link: string; syncedAt: string } | null | undefined;
  agendaFingerprint?: string | undefined;
  agendaError?: string | undefined;
  notes?: string;
  /** External photo URLs (e.g. TimeTree attachments that could not be fetched automatically). */
  externalPhotoLinks?: string[];
  compteRendu?: string;
  compteRenduValideLe?: string;
  id: string;
  date: string;
  lieu: "Cabinet" | "Domicile" | "Résidence";
  motif: string;
  motifs?: string[];
  anamnese: string;
  actes: string[];
  actesPieds?: { gauche: string[]; droit: string[] };
  acteAutre: string;
  photosAvant: Photo[];
  photosApres: Photo[];
  planSoin: string;
  consignes: string;
  suivi: string;
  prochainRdv: string;
  pansement: "Aucun" | "Décharge" | "Compresse humide" | "Autre";
  pansementAutre: string;
  produits: string;
  localisation: string;
  photosPansement: Photo[];
  transmissions: string;
  appareillageType: "" | "Orthoplastie" | "Orthonixie";
  appareillageDate: string;
  appareillageRemarques: string;
  typePied: string;
  pointsAppui: string;
  bilan: Bilan;
  pieds: { droit: FootEvaluation; gauche: FootEvaluation };
  praticienne: "" | "Peggy" | "Lucie" | "Sophie";
};
export type Patient = {
  id: string;
  createdAt: string;
  updatedAt?: string;
  dirty?: boolean;
  driveFileId?: string;
  docs?: { id: string; name: string; link: string }[];
  allergie: boolean | null;
  allergieDetail: string;
  nom: string;
  prenom: string;
  naissance: string;
  adresse: string;
  cp?: string;
  commune?: string;
  adresseInfo?: string;
  tel: string;
  email: string;
  responsable?: ResponsiblePerson;
  mutuelle: string;
  /** How the patient found the cabinet (shared referral list). */
  referral?: string;
  referralOther?: string;
  medecin: string;
  medecinAdresse?: string;
  medecinTel?: string;
  chirurgie: string;
  pathologies: string;
  chirurgies: Chirurgie[];
  pathologiesList: Pathologie[];
  medications: Medication[];
  visits: Visit[];
  /** Fiche créée automatiquement (Doctoranytime) à compléter par l'équipe. */
  ficheACompleter?: boolean;
  source?: { kind: 'doctoranytime'; messageId: string; rdv: string; motif: string };
};

export const ACTES = ["Soin de base", "Résection spicule/cor", "Fraisage", "Hyperkératose/Cor", "Ongle incarné", "Traitement mycose", "Orthoplastie", "Orthonixie", "Taping", "Autre"];
export const BILAN_ZONES = [
  { id: "avantPied", label: "Avant-pied", items: ["Hallux Valgus", "Hallux Rigidus", "Quintus Varus / Bunionette", "Métatarsalgies", "Névrome de Morton", "Lésions des sésamoïdes"] },
  { id: "orteils", label: "Orteils & griffes", items: ["Griffe proximale", "Griffe distale", "Griffe totale", "Griffe totale inversée", "Orteil en marteau", "Clinodactylie"] },
  { id: "conflit", label: "Conflit mécanique", items: ["Conflit dorsal", "Conflit apical", "Conflit interdigital"] },
  { id: "lesion", label: "Type de lésion observée", items: ["Hyperkératose / Cor", "Ulcération / Peau fine"] },
  { id: "maintienPied", label: "Maintien-pied", items: ["Pied plat", "Lésions de Lisfranc"] },
  { id: "arrierePied", label: "Arrière-pied", items: ["Haglund", "Fasciite plantaire", "Tendinopathie d'Achille", "Épine calcanéenne"] },
  { id: "cheville", label: "Cheville", items: ["Entorse", "Instabilité", "Conflit articulaire", "Arthrose"] },
] as const;
export const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
export const today = () => new Date().toISOString().slice(0, 10);

export const newVisit = (): Visit => ({
  id: uid(), date: today(), lieu: "Cabinet", motif: "", anamnese: "", actes: [], acteAutre: "",
  photosAvant: [], photosApres: [], planSoin: "", consignes: "", suivi: "", prochainRdv: "",
  pansement: "Aucun", pansementAutre: "", produits: "", localisation: "", photosPansement: [],
  transmissions: "", appareillageType: "", appareillageDate: "", appareillageRemarques: "",
  typePied: "", pointsAppui: "", bilan: {},
  pieds: { droit: emptyFoot(), gauche: emptyFoot() }, praticienne: "",
});
export const newPatient = (): Patient => ({
  id: uid(), createdAt: new Date().toISOString(), allergie: null, allergieDetail: "", nom: "", prenom: "",
  naissance: "", adresse: "", tel: "", email: "", mutuelle: "", medecin: "", chirurgie: "", pathologies: "",
  responsable: { nom: "", prenom: "", lien: "", tel: "", email: "", destinatairePrincipal: false },
  chirurgies: [], pathologiesList: [], medications: [], visits: [],
});

// Fill fields added after a record was created, and fold legacy free-text
// antécédents into the dynamic lists.
export function migratePatient(p: Patient): Patient {
  const chirurgies = p.chirurgies ?? (p.chirurgie ? [{ id: uid(), label: p.chirurgie, annee: "" }] : []);
  const pathologiesList = p.pathologiesList ?? (p.pathologies ? [{ id: uid(), label: p.pathologies, periode: "Actuelle" as const }] : []);
  const visits = (Array.isArray(p.visits) ? p.visits : []).map((v) => ({
    ...newVisit(),
    ...v,
    actes: Array.isArray(v.actes) ? v.actes : [],
    photosAvant: Array.isArray(v.photosAvant) ? v.photosAvant : [],
    photosApres: Array.isArray(v.photosApres) ? v.photosApres : [],
    photosPansement: Array.isArray(v.photosPansement) ? v.photosPansement : [],
    typePied: v.typePied ?? "",
    pointsAppui: v.pointsAppui ?? "",
    bilan: v.bilan ?? {},
    pieds: { droit: v.pieds?.droit ?? emptyFoot(), gauche: v.pieds?.gauche ?? emptyFoot() },
    praticienne: v.praticienne ?? "",
  }));
  return { ...p, responsable: p.responsable ?? { nom: "", prenom: "", lien: "", tel: "", email: "", destinatairePrincipal: false }, chirurgies, pathologiesList, visits, docs: p.docs ?? [], medications: p.medications ?? [] };
}

export function compressImage(file: File, max = 1280): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      const ctx = c.getContext("2d");
      if (!ctx) { URL.revokeObjectURL(img.src); rej(new Error("Photo non disponible")); return; }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      const webp = c.toDataURL("image/webp", 0.78);
      if (webp.startsWith("data:image/webp;base64,") && webp.length <= 2_200_000) {
        res(webp);
        return;
      }
      const jpeg = c.toDataURL("image/jpeg", 0.8);
      res(jpeg.length <= 2_200_000 ? jpeg : c.toDataURL("image/jpeg", 0.62));
    };
    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      rej(new Error("Photo illisible. Essayez un autre format (JPEG, PNG ou WebP)."));
    };
    img.src = URL.createObjectURL(file);
  });
}
