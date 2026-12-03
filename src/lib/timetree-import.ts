import Papa from "papaparse";
import { brusselsToUtc, appointmentDuration, timeToMinutes } from "./booking-rules";
import { defaultAccount } from "./accounting";
import { sectorFromAddress } from "./home-sectors";
import { classifyAccountingRows, type AccountingValidation } from "./accounting-review";

export type TimeTreePractitioner = "Peggy" | "Lucie" | "Sophie" | "À vérifier";
export type TimeTreeStatus = "confirmed" | "cancelled";

export type TimeTreeRawRow = {
  rowNumber: number;
  date: string;
  time: string;
  practitioner: string;
  status: string;
  color: string;
  lastName: string;
  firstName: string;
  birthDate: string;
  address: string;
  comments: string;
  title: string;
  photoFiles: string;
};

export type TimeTreeParsedRow = {
  rowNumber: number;
  date: string;
  startTime: string;
  endTime: string;
  startsAtIso: string;
  endsAtIso: string;
  takenAtLocal: string;
  practitioner: TimeTreePractitioner;
  status: TimeTreeStatus;
  statusLabel: "Confirmé" | "Annulé / Lapin";
  color: string;
  lastName: string;
  firstName: string;
  birthDate: string | null;
  location: "cabinet" | "domicile";
  address: string;
  sector: string;
  comments: string;
  referral: "Doctoranytime" | "Import TimeTree";
  amountCents: number;
  validationStatus: AccountingValidation;
  commissionPercent: number;
  reviewManual?: boolean;
  photoUrls: string[];
  photoFileNames: string[];
  needsReview: boolean;
  reviewReasons: string[];
  valid: boolean;
  error: string;
};

export type LocalPhotoMatchTarget = {
  key: string;
  date: string;
  startTime: string;
  lastName: string;
  firstName: string;
  photoFileNames?: string[];
};

export type LocalPhotoMatchResult = {
  matched: { fileName: string; fileIndex: number; targetKey: string; reason: string }[];
  unmatched: { fileName: string; fileIndex: number; reason: string }[];
};

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function validCalendarDate(year: number, month: number, day: number): string | null {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day, 12));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function parseTimeTreeDate(raw: unknown, isBirthDate = false): string | null {
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    return validCalendarDate(raw.getUTCFullYear(), raw.getUTCMonth() + 1, raw.getUTCDate());
  }
  const text = String(raw ?? "").trim();
  if (!text) return null;
  const iso = text.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:[T\s].*)?$/);
  if (iso) return validCalendarDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const dmy = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:\s.*)?$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const rawYear = dmy[3] ?? "";
    const year = rawYear.length === 2
      ? Number(isBirthDate ? (Number(rawYear) > 26 ? `19${rawYear}` : `20${rawYear}`) : `20${rawYear}`)
      : Number(rawYear);
    return validCalendarDate(year, month, day);
  }
  return null;
}

function formatClock(hour: number, minute: number): string | null {
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function parseTimeTreeTime(raw: unknown): { startTime: string; endTime: string | null; missing: boolean } {
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    const hh = raw.getUTCHours();
    const mm = raw.getUTCMinutes();
    return { startTime: formatClock(hh, mm) ?? "09:00", endTime: null, missing: false };
  }
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw < 1) {
    const totalMinutes = Math.round(raw * 24 * 60);
    return { startTime: formatClock(Math.floor(totalMinutes / 60) % 24, totalMinutes % 60) ?? "09:00", endTime: null, missing: false };
  }
  const text = String(raw ?? "").trim();
  if (!text) return { startTime: "09:00", endTime: null, missing: true };
  const matches = [...text.matchAll(/\b(\d{1,2})\s*(?:[:hH.])\s*(\d{2})(?::\d{2})?\b|\b(\d{1,2})\s*[hH]\b/g)];
  const clocks = matches
    .map((m) => formatClock(Number(m[1] ?? m[3]), Number(m[2] ?? 0)))
    .filter((v): v is string => Boolean(v));
  if (clocks.length === 0) return { startTime: "09:00", endTime: null, missing: true };
  return { startTime: clocks[0]!, endTime: clocks[1] ?? null, missing: false };
}

function matchKnownPractitioner(text: string): "Peggy" | "Lucie" | "Sophie" | null {
  const norm = normalizeText(text);
  if (!norm) return null;
  const found: ("Peggy" | "Lucie" | "Sophie")[] = [];
  if (/\blucie\b/.test(norm)) found.push("Lucie");
  if (/\bpeggy\b/.test(norm)) found.push("Peggy");
  if (/\bsophie\b/.test(norm)) found.push("Sophie");
  return found.length === 1 ? found[0]! : null;
}

export function practitionerFromTimeTreeColor(color: string): "Peggy" | "Lucie" | "Sophie" | null {
  const norm = normalizeText(color);
  if (!norm) return null;
  if (/\b(mauve|violet|violette|purple|lilas|lavande|prune|parme)\b/.test(norm)) return "Lucie";
  if (/\b(jaune|yellow|or|gold|dore|doree|moutarde|citron)\b/.test(norm)) return "Peggy";
  if (/\b(bleu|bleue|blue|cyan|turquoise|marine|azur|cobalt)\b/.test(norm)) return "Sophie";
  return null;
}

export function isCancelledTimeTreeRow(color: string, status: string): boolean {
  const normColor = normalizeText(color);
  const normStatus = normalizeText(status);
  if (/\b(gris|grise|grey|gray|noir|noire|black|anthracite|charbon)\b/.test(normColor)) return true;
  if (/^#(0{3,6}|1{3,6}|2{3,6}|3{3,6}|4{3,6}|5{3,6}|6{3,6}|7{3,6}|808080|9{3,6}|a{6})$/i.test(color.trim())) return true;
  if (/\b(annul\w*|lapin\w*|absent\w*|no show|noshow|cancel\w*)\b/.test(normStatus)) return true;
  return false;
}

export function parsePhotoColumn(value: string): { photoUrls: string[]; photoFileNames: string[] } {
  const entries = value
    .split(/[;\r\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const photoUrls: string[] = [];
  const photoFileNames: string[] = [];
  const seenUrl = new Set<string>();
  const seenFile = new Set<string>();
  for (const item of entries) {
    if (/^https?:\/\//i.test(item)) {
      if (!seenUrl.has(item)) {
        seenUrl.add(item);
        photoUrls.push(item);
      }
    } else {
      const base = item.split(/[\\/]/).pop()?.trim() ?? item;
      if (base && !seenFile.has(base.toLowerCase())) {
        seenFile.add(base.toLowerCase());
        photoFileNames.push(base);
      }
    }
  }
  return { photoUrls, photoFileNames };
}

export function splitBelgianAddress(address: string): { street: string; cp: string; commune: string } {
  const trimmed = address.trim();
  if (!trimmed) return { street: "", cp: "", commune: "" };
  const match = trimmed.match(/^(.*?)[,\s]+([1-9]\d{3})\s+(.+)$/);
  if (!match) return { street: trimmed, cp: "", commune: "" };
  return {
    street: (match[1] ?? "").replace(/,\s*$/, "").trim(),
    cp: match[2] ?? "",
    commune: (match[3] ?? "").trim(),
  };
}

export function resolveTimeTreeRow(raw: TimeTreeRawRow): TimeTreeParsedRow {
  const date = parseTimeTreeDate(raw.date, false);
  const parsedTime = parseTimeTreeTime(raw.time);
  const birthDate = parseTimeTreeDate(raw.birthDate, true);
  const cancelled = isCancelledTimeTreeRow(raw.color, `${raw.status} ${raw.title} ${raw.comments}`);
  const reviewReasons: string[] = [];

  const searchBlob = [raw.comments, raw.title, raw.status, raw.color].filter(Boolean).join(" ");
  const isDoctoranytime = /doctoranytime/i.test(searchBlob);

  let practitioner: TimeTreePractitioner | null = matchKnownPractitioner(raw.practitioner);
  if (!practitioner) practitioner = practitionerFromTimeTreeColor(raw.color);
  if (!practitioner) practitioner = matchKnownPractitioner([raw.comments, raw.title, raw.status].join(" "));
  if (!practitioner) {
    practitioner = "À vérifier";
    reviewReasons.push(
      isDoctoranytime
        ? "RDV Doctoranytime sans nom de praticienne détecté"
        : "Praticienne non détectée (couleur ou commentaire à vérifier)",
    );
  }

  const lastName = raw.lastName.trim();
  const firstName = raw.firstName.trim();
  if (!lastName && !firstName) {
    reviewReasons.push("Nom et prénom absents");
  }
  if (parsedTime.missing) {
    reviewReasons.push("Heure absente (09h00 appliqué par défaut)");
  }

  const trimmedAddress = raw.address.trim();
  const isCabinetAddress = !trimmedAddress || /\b(cabinet|eeuwfeestlaan\s*6)\b/i.test(trimmedAddress);
  const location: "cabinet" | "domicile" = isCabinetAddress ? "cabinet" : "domicile";
  const finalAddress = !trimmedAddress ? "" : isCabinetAddress ? "Eeuwfeestlaan 6, 1860 Meise" : trimmedAddress;
  const sector = location === "domicile" ? sectorFromAddress(finalAddress)?.slug ?? "" : "";
  const amountCents = cancelled ? 0 : defaultAccount(location, date ?? undefined).amount_cents;
  const validationStatus: AccountingValidation = cancelled ? "Exclu" : reviewReasons.length ? "À vérifier" : "OK";

  const { photoUrls, photoFileNames } = parsePhotoColumn(raw.photoFiles);

  if (!date) {
    return {
      rowNumber: raw.rowNumber,
      date: "",
      startTime: parsedTime.startTime,
      endTime: "",
      startsAtIso: "",
      endsAtIso: "",
      takenAtLocal: "",
      practitioner,
      status: cancelled ? "cancelled" : "confirmed",
      statusLabel: cancelled ? "Annulé / Lapin" : "Confirmé",
      color: raw.color.trim(),
      lastName,
      firstName,
      birthDate,
      location,
      address: finalAddress,
      sector,
      comments: [raw.title.trim(), raw.comments.trim()].filter(Boolean).join(" — "),
      referral: isDoctoranytime ? "Doctoranytime" : "Import TimeTree",
      amountCents,
      validationStatus,
      commissionPercent: 20,
      photoUrls,
      photoFileNames,
      needsReview: true,
      reviewReasons: ["Date absente ou illisible"],
      valid: false,
      error: "Date absente ou illisible",
    };
  }

  const startMinutes = timeToMinutes(parsedTime.startTime);
  const defaultDuration = appointmentDuration(location);
  const endMinutes = parsedTime.endTime && timeToMinutes(parsedTime.endTime) > startMinutes
    ? timeToMinutes(parsedTime.endTime)
    : startMinutes + defaultDuration;
  const startMs = brusselsToUtc(date, startMinutes);
  const endMs = brusselsToUtc(date, endMinutes);
  const endClock = `${String(Math.floor(endMinutes / 60) % 24).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;

  return {
    rowNumber: raw.rowNumber,
    date,
    startTime: parsedTime.startTime,
    endTime: endClock,
    startsAtIso: new Date(startMs).toISOString(),
    endsAtIso: new Date(endMs).toISOString(),
    takenAtLocal: `${date}T${parsedTime.startTime}`,
    practitioner,
    status: cancelled ? "cancelled" : "confirmed",
    statusLabel: cancelled ? "Annulé / Lapin" : "Confirmé",
    color: raw.color.trim(),
    lastName,
    firstName,
    birthDate,
    location,
    address: finalAddress,
    sector,
    comments: [raw.title.trim(), raw.comments.trim()].filter(Boolean).join(" — "),
    referral: isDoctoranytime ? "Doctoranytime" : "Import TimeTree",
    amountCents,
    validationStatus,
    commissionPercent: 20,
    photoUrls,
    photoFileNames,
    needsReview: reviewReasons.length > 0,
    reviewReasons,
    valid: true,
    error: "",
  };
}

const COLUMN_ALIASES: Record<keyof Omit<TimeTreeRawRow, "rowNumber">, string[]> = {
  date: ["date", "date_rdv", "date_soin", "jour"],
  time: ["heure", "heure_rdv", "heure_debut", "horaire", "time"],
  practitioner: ["praticienne", "praticien", "soignante", "collaboratrice"],
  status: ["statut", "status", "etat", "situation"],
  color: ["couleur_timetree", "couleur", "color", "timetree_color", "couleur_agenda"],
  lastName: ["nom", "nom_patient", "nom_de_famille", "lastname", "last_name"],
  firstName: ["prenom", "prenom_patient", "firstname", "first_name"],
  birthDate: ["date_naissance", "date_de_naissance", "naissance", "ddn", "birth_date", "birthdate"],
  address: ["adresse", "adresse_patient", "adresse_soin", "lieu_adresse", "address"],
  comments: ["commentaires", "commentaire", "notes", "note", "detail", "details", "description", "remarques"],
  title: ["titre", "title", "evenement", "intitule", "objet"],
  photoFiles: ["fichiers_photos", "fichier_photo", "fichiers_photo", "photos", "photo", "urls_photos", "liens_photos", "pieces_jointes"],
};

export function parseTimeTreeMatrix(matrix: unknown[][]): TimeTreeParsedRow[] {
  const nonEmpty = matrix.filter((row) => row.some((cell) => String(cell ?? "").trim() !== ""));
  if (nonEmpty.length < 2) return [];
  const headerRow = nonEmpty[0]!.map((h) => normalizeHeader(String(h ?? "")));
  const indexOf = (field: keyof Omit<TimeTreeRawRow, "rowNumber">): number => {
    const aliases = COLUMN_ALIASES[field];
    return headerRow.findIndex((h) => aliases.includes(h));
  };
  const map = {
    date: indexOf("date"),
    time: indexOf("time"),
    practitioner: indexOf("practitioner"),
    status: indexOf("status"),
    color: indexOf("color"),
    lastName: indexOf("lastName"),
    firstName: indexOf("firstName"),
    birthDate: indexOf("birthDate"),
    address: indexOf("address"),
    comments: indexOf("comments"),
    title: indexOf("title"),
    photoFiles: indexOf("photoFiles"),
  };
  if (map.date < 0 && map.lastName < 0) return [];

  const readCell = (row: unknown[], idx: number): string => {
    if (idx < 0) return "";
    const value = row[idx];
    if (value instanceof Date) return value.toISOString();
    return String(value ?? "").trim();
  };
  const readPhotosCell = (row: unknown[]): string => {
    if (map.photoFiles < 0) return "";
    // If Fichiers_photos is the last column in a semicolon-delimited CSV without quotes,
    // extra trailing cells are additional semicolon-separated photo URLs/filenames.
    if (map.photoFiles === headerRow.length - 1 && row.length > headerRow.length) {
      return row
        .slice(map.photoFiles)
        .map((v) => String(v ?? "").trim())
        .filter(Boolean)
        .join(";");
    }
    return readCell(row, map.photoFiles);
  };

  // Quoted CSV newlines are already handled by Papa. Repair unquoted continuation
  // fragments only when they lack a date and cannot be a complete identity row.
  const repaired: unknown[][] = [];
  for (const current of nonEmpty.slice(1)) {
    const previous = repaired[repaired.length - 1];
    const continuation = map.date >= 0 && !parseTimeTreeDate(current[map.date])
      && current.length < headerRow.length;
    if (continuation && previous) {
      if (previous.length < headerRow.length) {
        const last = previous.length - 1;
        previous[last] = `${String(previous[last] ?? "")}\n${String(current[0] ?? "")}`;
        previous.push(...current.slice(1));
      } else {
        const target = map.comments >= 0 ? map.comments : map.address;
        if (target >= 0) previous[target] = `${String(previous[target] ?? "")}\n${current.map(v => String(v ?? "")).join(" ")}`;
      }
    } else repaired.push([...current]);
  }
  const rows: TimeTreeParsedRow[] = [];
  for (let i = 0; i < repaired.length; i++) {
    const r = repaired[i];
    if (!r) continue;
    const raw: TimeTreeRawRow = {
      rowNumber: i + 1,
      date: map.date >= 0 && r[map.date] instanceof Date ? parseTimeTreeDate(r[map.date], false) ?? "" : readCell(r, map.date),
      time: map.time >= 0 && (r[map.time] instanceof Date || typeof r[map.time] === "number")
        ? parseTimeTreeTime(r[map.time]).startTime
        : readCell(r, map.time),
      practitioner: readCell(r, map.practitioner),
      status: readCell(r, map.status),
      color: readCell(r, map.color),
      lastName: readCell(r, map.lastName),
      firstName: readCell(r, map.firstName),
      birthDate: map.birthDate >= 0 && r[map.birthDate] instanceof Date ? parseTimeTreeDate(r[map.birthDate], true) ?? "" : readCell(r, map.birthDate),
      address: readCell(r, map.address),
      comments: readCell(r, map.comments),
      title: readCell(r, map.title),
      photoFiles: readPhotosCell(r),
    };
    if (!raw.date && !raw.lastName && !raw.firstName && !raw.comments) continue;
    rows.push(resolveTimeTreeRow(raw));
  }
  const reviews = classifyAccountingRows(rows.map(r => ({ id: String(r.rowNumber), starts_at: r.startsAtIso, last_name: r.lastName, first_name: r.firstName, title: `${r.lastName} ${r.firstName}`, comments: r.comments, practitioner: r.practitioner, status: r.status, birth_date: r.birthDate, address: r.address })));
  const seenOff = new Map<string, TimeTreeParsedRow>();
  return rows.map(r => {
    const review = reviews[String(r.rowNumber)];
    if (!review || review.validation === "OK") return r;
    return { ...r, validationStatus: review.validation, needsReview: true, reviewReasons: [...r.reviewReasons, review.reason] };
  }).filter(r => {
    if (!/\b(off|indisponibilite\w*)\b/.test(normalizeText(`${r.lastName} ${r.firstName} ${r.comments}`))) return true;
    const key = `${r.date}|${r.startTime}|${r.endTime}|${r.practitioner}`;
    const retained = seenOff.get(key);
    if (retained) {
      if (!retained.reviewReasons.includes("Repères répétitifs regroupés : un seul par créneau")) retained.reviewReasons.push("Repères répétitifs regroupés : un seul par créneau");
      return false;
    }
    seenOff.set(key, r); return true;
  });
}

export function parseTimeTreeCsv(text: string): TimeTreeParsedRow[] {
  const cleaned = text.replace(/^\uFEFF/, "");
  const parsed = Papa.parse<string[]>(cleaned, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [";", ",", "\t"],
  });
  return parseTimeTreeMatrix(parsed.data);
}

const NOISE_TOKENS = new Set([
  "img", "dsc", "pxl", "photo", "photos", "pic", "image", "avant", "apres",
  "pied", "pieds", "gauche", "droit", "droite", "soin", "soins", "timetree",
  "jpg", "jpeg", "png", "webp", "heic", "heif", "gif",
]);

export function parsePhotoFileName(fileName: string): { date: string | null; time: string | null; nameTokens: string[] } {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  const withoutExt = base.replace(/\.[a-z0-9]{2,5}$/i, "");
  let rest = withoutExt;
  let date: string | null = null;

  const isoMatch = rest.match(/(?:^|[^0-9])(\d{4})[-._](\d{2})[-._](\d{2})(?=$|[^0-9])/);
  if (isoMatch) {
    date = validCalendarDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    rest = rest.replace(isoMatch[0], " ");
  } else {
    const dmyMatch = rest.match(/(?:^|[^0-9])(\d{2})[-._](\d{2})[-._](\d{4})(?=$|[^0-9])/);
    if (dmyMatch) {
      date = validCalendarDate(Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1]));
      rest = rest.replace(dmyMatch[0], " ");
    } else {
      const compactMatch = rest.match(/(?:^|[^0-9])(20\d{2})(\d{2})(\d{2})(?=$|[^0-9])/);
      if (compactMatch) {
        date = validCalendarDate(Number(compactMatch[1]), Number(compactMatch[2]), Number(compactMatch[3]));
        rest = rest.replace(compactMatch[0], " ");
      }
    }
  }

  let time: string | null = null;
  const timeMatch = rest.match(/(?:^|[\s_-])(\d{1,2})\s*[hH:]\s*(\d{2})(?:$|[\s_-])/);
  if (timeMatch) {
    time = formatClock(Number(timeMatch[1]), Number(timeMatch[2]));
    rest = rest.replace(timeMatch[0], " ");
  }

  const nameTokens = normalizeText(rest)
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !/^\d+$/.test(token) && !NOISE_TOKENS.has(token));

  return { date, time, nameTokens };
}

export function matchLocalPhotosToRows(fileNames: string[], targets: LocalPhotoMatchTarget[]): LocalPhotoMatchResult {
  const matched: LocalPhotoMatchResult["matched"] = [];
  const unmatched: LocalPhotoMatchResult["unmatched"] = [];

  for (let fileIndex = 0; fileIndex < fileNames.length; fileIndex++) {
    const fileName = fileNames[fileIndex]!;
    const baseLower = (fileName.split(/[\\/]/).pop() ?? fileName).trim().toLowerCase();

    const directMatches = targets.filter((t) =>
      (t.photoFileNames ?? []).some((n) => n.trim().toLowerCase() === baseLower),
    );
    if (directMatches.length === 1) {
      matched.push({ fileName, fileIndex, targetKey: directMatches[0]!.key, reason: "Nom de fichier indiqué dans le CSV" });
      continue;
    }

    const parsed = parsePhotoFileName(fileName);
    if (!parsed.date) {
      unmatched.push({ fileName, fileIndex, reason: "Date absente du nom du fichier et fichier non listé dans le CSV" });
      continue;
    }

    const sameDate = targets.filter((t) => t.date === parsed.date);
    if (!sameDate.length) {
      unmatched.push({ fileName, fileIndex, reason: `Aucun rendez-vous trouvé à la date ${parsed.date}` });
      continue;
    }

    const nameMatches = sameDate.filter((t) => {
      const lastTokens = normalizeText(t.lastName).split(/\s+/).filter((w) => w.length >= 2);
      const firstTokens = normalizeText(t.firstName).split(/\s+/).filter((w) => w.length >= 2);
      if (!lastTokens.length && !firstTokens.length) return false;
      const hasLast = lastTokens.length > 0 && lastTokens.every((tok) => parsed.nameTokens.includes(tok));
      const hasFirst = firstTokens.length > 0 && firstTokens.every((tok) => parsed.nameTokens.includes(tok));
      if (lastTokens.length && firstTokens.length) return hasLast && (hasFirst || parsed.nameTokens.length === lastTokens.length);
      return hasLast || hasFirst;
    });

    let candidates = nameMatches;
    if (parsed.time) {
      const fileMins = timeToMinutes(parsed.time);
      const exactTime = candidates.filter((t) => t.startTime === parsed.time);
      if (exactTime.length) {
        candidates = exactTime;
      } else {
        const nearTime = candidates.filter((t) => Math.abs(timeToMinutes(t.startTime) - fileMins) <= 15);
        if (nearTime.length) candidates = nearTime;
        else if (candidates.length > 0) {
          // Time in filename does not match any candidate of this patient on this day → do not attach blindly.
          candidates = [];
        }
      }
    }

    if (candidates.length === 1) {
      matched.push({
        fileName,
        fileIndex,
        targetKey: candidates[0]!.key,
        reason: parsed.time ? "Date, heure et patient correspondants" : "Date et patient correspondants",
      });
    } else if (candidates.length > 1) {
      unmatched.push({ fileName, fileIndex, reason: "Plusieurs rendez-vous correspondent (précisez l’heure dans le nom)" });
    } else {
      unmatched.push({ fileName, fileIndex, reason: "Aucun rendez-vous ne correspond à cette date, heure et identité" });
    }
  }

  return { matched, unmatched };
}

export function isAllowedPhotoUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return false;
    if (host.startsWith("[") || host.includes(":")) return false;
    return true;
  } catch {
    return false;
  }
}

export function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https:\/\/[^\s<>)"']+/gi) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const clean = raw.replace(/[.,;]+$/, "");
    if (!seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}