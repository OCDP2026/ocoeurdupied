import type { SupabaseClient } from "@supabase/supabase-js";
import type { Json } from "@/integrations/supabase/types";
import { migratePatient, newPatient, newVisit, type Patient, type Photo, type Visit } from "./anamnesis/model";
import { isAllowedPhotoUrl, splitBelgianAddress } from "./timetree-import";

const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

export type ImportedUrlPhotoResult =
  | { ok: true; photo: Photo; url: string }
  | { ok: false; url: string; reason: string };

function detectImageType(bytes: Uint8Array, contentType: string | null): { mime: string; ext: string } | null {
  const ct = (contentType ?? "").toLowerCase().split(";")[0]?.trim() ?? "";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mime: "image/png", ext: "png" };
  }
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return { mime: "image/webp", ext: "webp" };
  }
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return { mime: "image/gif", ext: "gif" };
  }
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return { mime: ct.startsWith("image/") ? ct : "image/heic", ext: "heic" };
  }
  if (ct === "image/jpeg" || ct === "image/jpg") return { mime: "image/jpeg", ext: "jpg" };
  if (ct === "image/png") return { mime: "image/png", ext: "png" };
  if (ct === "image/webp") return { mime: "image/webp", ext: "webp" };
  if (ct === "image/gif") return { mime: "image/gif", ext: "gif" };
  if (ct === "image/heic" || ct === "image/heif") return { mime: ct, ext: "heic" };
  return null;
}

async function shortHash(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)]
    .slice(0, 10)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function labelFromPhotoUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const seg = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() ?? "");
    if (seg && seg.length <= 60) return `TimeTree — ${seg}`;
  } catch {
    // ignore
  }
  return "Photo TimeTree";
}

export async function fetchAndStoreTimeTreePhotoUrl(
  url: string,
  bookingId: string,
  takenAtLocal: string,
  client: SupabaseClient,
): Promise<ImportedUrlPhotoResult> {
  if (!isAllowedPhotoUrl(url)) {
    return { ok: false, url, reason: "Lien non autorisé (HTTPS public requis)" };
  }
  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(12000),
      headers: { Accept: "image/*,*/*;q=0.8" },
    });
    if (!response.ok) {
      return { ok: false, url, reason: `Lien inaccessible (${response.status})` };
    }
    if (response.url && !isAllowedPhotoUrl(response.url)) {
      return { ok: false, url, reason: "Redirection vers une adresse non autorisée" };
    }
    const declaredLength = Number(response.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_PHOTO_BYTES) {
      return { ok: false, url, reason: "Image trop volumineuse (> 15 Mo)" };
    }
    const buffer = await response.arrayBuffer();
    if (!buffer.byteLength || buffer.byteLength > MAX_PHOTO_BYTES) {
      return { ok: false, url, reason: "Image vide ou trop volumineuse" };
    }
    const bytes = new Uint8Array(buffer);
    const detected = detectImageType(bytes, response.headers.get("content-type"));
    if (!detected) {
      return { ok: false, url, reason: "Le lien ne renvoie pas une image directe (peut nécessiter une connexion TimeTree)" };
    }
    const hash = await shortHash(url);
    const storagePath = `${bookingId}/timetree-${hash}.${detected.ext}`;
    const upload = await client.storage
      .from("clinical-photos")
      .upload(storagePath, bytes, { contentType: detected.mime, upsert: true });
    if (upload.error) {
      return { ok: false, url, reason: "Enregistrement dans le stockage impossible" };
    }
    const photo: Photo = {
      id: `tt-${hash}`,
      data: "",
      storagePath,
      takenAt: takenAtLocal,
      recordedAt: new Date().toISOString(),
      title: labelFromPhotoUrl(url),
      source: "timetree",
    };
    return { ok: true, photo, url };
  } catch {
    return { ok: false, url, reason: "Téléchargement impossible ou délai dépassé" };
  }
}

export type MergeTimeTreeDossierInput = {
  bookingId: string;
  lastName: string;
  firstName: string;
  birthDate: string | null;
  address: string;
  phone?: string;
  email?: string;
  location: "cabinet" | "domicile";
  date: string;
  startsAtIso: string;
  practitioner: "Peggy" | "Lucie" | "Sophie" | "À vérifier";
  actorName: string;
  comments: string;
  status: "confirmed" | "cancelled";
  referral: "Doctoranytime" | "Import TimeTree";
  photos: Photo[];
  photoStage?: "avant" | "apres";
  photoSide?: "gauche" | "droit" | "libre";
  fallbackLinks: string[];
};

function appendUniqueLine(existing: string, addition: string): string {
  const cleanExisting = existing.trim();
  const cleanAddition = addition.trim();
  if (!cleanAddition) return cleanExisting;
  if (!cleanExisting) return cleanAddition;
  if (cleanExisting.includes(cleanAddition)) return cleanExisting;
  return `${cleanExisting}\n${cleanAddition}`;
}

export async function mergeTimeTreeDossier(
  client: SupabaseClient,
  input: MergeTimeTreeDossierInput,
): Promise<{ ok: boolean; photosAdded: number; linksAdded: number }> {
  const readRes = await client.rpc("read_clinical_dossier", { _booking_id: input.bookingId });
  if (readRes.error || !readRes.data) return { ok: false, photosAdded: 0, linksAdded: 0 };
  const payload = readRes.data as unknown as {
    record: { dossier: Patient; version: number } | null;
  };
  const currentVersion = payload.record?.version ?? 0;
  const base: Patient = payload.record
    ? migratePatient({ ...newPatient(), ...payload.record.dossier })
    : {
        ...newPatient(),
        id: input.bookingId,
        nom: input.lastName,
        prenom: input.firstName,
        naissance: input.birthDate ?? "",
        adresse: "",
        visits: [],
      };

  const parsedAddr = splitBelgianAddress(input.address);
  const merged: Patient = {
    ...base,
    nom: base.nom?.trim() || input.lastName,
    prenom: base.prenom?.trim() || input.firstName,
    naissance: base.naissance && base.naissance !== "1900-01-01" ? base.naissance : (input.birthDate ?? ""),
    adresse: base.adresse?.trim() || parsedAddr.street || input.address,
    cp: base.cp?.trim() || parsedAddr.cp,
    commune: base.commune?.trim() || parsedAddr.commune,
    tel: base.tel?.trim() || input.phone?.trim() || "",
    email: base.email?.trim() || input.email?.trim() || "",
    ...(base.referral || input.referral === "Doctoranytime" ? { referral: base.referral || "Doctoranytime" } : {}),
    updatedAt: new Date().toISOString(),
  };

  const visitPrac: "" | "Peggy" | "Lucie" | "Sophie" =
    input.practitioner === "Peggy" || input.practitioner === "Lucie" || input.practitioner === "Sophie"
      ? input.practitioner
      : "";

  const visits: Visit[] = [...merged.visits];
  let targetIndex = visits.findIndex((v) => v.id === input.bookingId);
  if (targetIndex < 0) targetIndex = visits.findIndex((v) => v.date === input.date);
  if (targetIndex < 0) {
    visits.unshift({
      ...newVisit(),
      id: input.bookingId,
      date: input.date,
      lieu: input.location === "domicile" ? "Domicile" : "Cabinet",
      praticienne: visitPrac,
      motif: input.status === "cancelled" ? "Annulé / Lapin (TimeTree)" : "Soin importé depuis TimeTree",
    });
    targetIndex = 0;
  }

  const currentVisit = visits[targetIndex]!;
  const existingPaths = new Set(
    [...currentVisit.photosAvant, ...currentVisit.photosApres]
      .map((p) => p.storagePath)
      .filter((v): v is string => Boolean(v)),
  );
  const newPhotos = input.photos.filter((p) => !p.storagePath || !existingPaths.has(p.storagePath));
  const assignSlots = (existing: Photo[], incoming: Photo[]): Photo[] => {
    if (!incoming.length) return existing;
    const used = new Set(existing.map((p) => p.slot).filter((s): s is number => typeof s === "number"));
    const range = input.photoSide === "gauche" ? [0, 1, 2, 3, 4, 5] : input.photoSide === "droit" ? [8, 9, 10, 11, 12, 13] : [];
    const placed = incoming.map((photo) => {
      if (typeof photo.slot === "number") return photo;
      const nextSlot = range.find((slot) => !used.has(slot));
      if (nextSlot !== undefined) {
        used.add(nextSlot);
        return { ...photo, slot: nextSlot };
      }
      return photo;
    });
    return [...existing, ...placed];
  };
  const targetStage = input.photoStage === "apres" ? "apres" : "avant";
  const mergedAvant = targetStage === "avant" ? assignSlots(currentVisit.photosAvant, newPhotos) : currentVisit.photosAvant;
  const mergedApres = targetStage === "apres" ? assignSlots(currentVisit.photosApres, newPhotos) : currentVisit.photosApres;

  const existingLinks = new Set(currentVisit.externalPhotoLinks ?? []);
  const newLinks = input.fallbackLinks.filter((link) => !existingLinks.has(link));
  const mergedLinks = [...(currentVisit.externalPhotoLinks ?? []), ...newLinks];

  let suivi = currentVisit.suivi ?? "";
  let notes = currentVisit.notes ?? "";
  if (input.comments.trim()) {
    notes = appendUniqueLine(notes, input.comments);
    suivi = appendUniqueLine(suivi, input.comments);
  }
  if (input.status === "cancelled") {
    notes = appendUniqueLine(notes, "Statut TimeTree : Annulé / Lapin");
  }
  for (const link of newLinks) {
    suivi = appendUniqueLine(suivi, `Photo TimeTree : ${link}`);
  }

  const consentPrac = visitPrac || (input.actorName === "Peggy" || input.actorName === "Lucie" || input.actorName === "Sophie" ? input.actorName : "Sophie");
  const photoConsent =
    (mergedAvant.length > 0 || mergedApres.length > 0) && !currentVisit.photoConsent?.granted
      ? {
          granted: true,
          method: "Archive TimeTree (import historique)",
          at: input.startsAtIso,
          practitioner: consentPrac,
        }
      : currentVisit.photoConsent;

  visits[targetIndex] = {
    ...currentVisit,
    date: currentVisit.date || input.date,
    praticienne: currentVisit.praticienne || visitPrac,
    notes,
    suivi,
    photosAvant: mergedAvant,
    photosApres: mergedApres,
    ...(mergedLinks.length ? { externalPhotoLinks: mergedLinks } : {}),
    ...(photoConsent ? { photoConsent } : {}),
  };

  const finalDossier = { ...merged, visits };
  const writeRes = await client.rpc("write_clinical_dossier", {
    _booking_id: input.bookingId,
    _version: currentVersion,
    _dossier: JSON.parse(JSON.stringify(finalDossier)) as Json,
  });
  if (writeRes.error) return { ok: false, photosAdded: 0, linksAdded: 0 };
  return { ok: true, photosAdded: newPhotos.length, linksAdded: newLinks.length };
}