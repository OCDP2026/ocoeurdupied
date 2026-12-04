/** Accounting classification only: never merge clinical identities or change assignments. */
export type AccountingValidation = "OK" | "À vérifier" | "Doublon" | "Exclu";
export type ReviewAppointment = {
  id: string; starts_at: string; last_name?: string; first_name?: string;
  title?: string | undefined; comments?: string | undefined; practitioner?: string | undefined; status?: string | undefined;
  birth_date?: string | null | undefined; address?: string | undefined; phone?: string | undefined; email?: string | null | undefined;
};
export type AccountingReview = { validation: AccountingValidation; reason: string; duplicateOf?: string };
export const validationOptions: AccountingValidation[] = ["OK", "À vérifier", "Doublon", "Exclu"];
const prefixes = new Set(["ok", "med", "dr", "mr", "mme", "mad", "p", "ch", "h"]);
export function normalizeIdentity(text: string): string[] {
  return [...new Set(text.split(/\s*\/\s*(?:phone|email)\s*:/i)[0]?.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim()
    .split(/\s+/).filter(w => w && !prefixes.has(w)) ?? [])].sort();
}
function norm(text: string) { return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
const HOLIDAY_PHRASE = /\b(assomption|fete nationale|fetes? des peres|fetes? des meres|pentecote|lundi de pentecote|ascension|jour apres l ascension|fete du travail|toussaint|armistice|halloween|heure d hiver|heure d ete|nouvel an|jour de l an|paques|lundi de paques|dimanche de paques|vendredi saint|jeudi saint|epiphanie|saint sylvestre|saint nicolas|saint valentin|veille de noel|lendemain de noel|jour de noel|reveillon de noel)\b/;
const EXACT_NOEL = /^(la veille de |le lendemain de |veille de |lendemain de |jour de |reveillon de |joyeux )?noel$/;
/** True when a label represents a Belgian public holiday, feast day, or calendar marker (never matches real names like Noelle). */
export function isCalendarHolidayLabel(label: string): boolean {
  const cleaned = norm(label);
  if (!cleaned) return false;
  return HOLIDAY_PHRASE.test(cleaned) || EXACT_NOEL.test(cleaned);
}
export function nonPatientReason(label: string, comments = ""): string | null {
  if (isCalendarHolidayLabel(label) || HOLIDAY_PHRASE.test(norm(comments))) return "Jour férié ou repère calendaire — hors facturation";
  const text = norm(`${label} ${comments}`.replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+/gi, ""));
  if (/\b(indisponibilite\w*|off|reunion|test\w*|teteauxpieds|halloween)\b/.test(text)
    || /\b(o ?cdp agenda|ocoeurdupied agenda|la toussaint|l armistice|heure d hiver)\b/.test(text)) return "Repère interne, annulation ou indisponibilité — hors facturation";
  if (/^(doctor\s*anytime|doctoranytime)$/.test(norm(label)) || /^doctor\s*anytime$/.test(text)) return "DoctorAnytime sans identité patient";
  if (/\b(conge\w*|vacances|anniversaire|personnel|personnelle|pause|courses|dentiste|coiffeur)\b/.test(norm(label))) return "Ligne personnelle — hors facturation";
  if (/\bannul\w*\b/.test(text)) return "Annulation — hors facturation";
  return null;
}
function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) current[j] = Math.min((current[j - 1] ?? 0) + 1, (previous[j] ?? 0) + 1, (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = current;
  }
  return previous[b.length] ?? a.length;
}
export function sameAccountingPatient(a: ReviewAppointment, b: ReviewAppointment): boolean {
  if (a.birth_date && b.birth_date && a.birth_date !== "1900-01-01" && b.birth_date !== "1900-01-01" && a.birth_date !== b.birth_date) return false;
  const left = normalizeIdentity(`${a.last_name ?? ""} ${a.first_name ?? ""}`);
  const right = normalizeIdentity(`${b.last_name ?? ""} ${b.first_name ?? ""}`);
  if (left.length < 2 || right.length < 2) return false;
  if (left.join(" ") === right.join(" ")) return true;
  // Join surname particles (Van Buyten / Vanbuyte) and ignore isolated initials only for fuzzy review.
  const joined = (row: ReviewAppointment) => {
    const text = `${row.last_name ?? ""} ${row.first_name ?? ""}`;
    const clean = norm(text.split(/\s*\/\s*(?:phone|email)\s*:/i)[0] ?? "").replace(/\b(van|von|de|du)\s+(\w+)/g, "$1$2");
    return normalizeIdentity(clean).filter(w => w.length > 1).join("");
  };
  const l = joined(a), r = joined(b);
  if (Math.min(l.length, r.length) < 8) return false;
  return distance(l, r) <= (Math.min(l.length, r.length) >= 14 ? 2 : 1);
}
export function isRawDoctoranytime(row: ReviewAppointment): boolean {
  const text = `${row.title ?? ""} ${row.comments ?? ""} ${row.last_name ?? ""} ${row.first_name ?? ""}`;
  return /\/\s*Phone\s*:/i.test(text) && /\/\s*Email\s*:/i.test(text);
}
function quality(row: ReviewAppointment) {
  return (isRawDoctoranytime(row) ? -100 : 0) + (row.practitioner && row.practitioner !== "À vérifier" ? 20 : 0)
    + (row.address ? 3 : 0) + (row.birth_date && row.birth_date !== "1900-01-01" ? 3 : 0) + (row.phone ? 1 : 0);
}
const dayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" });
function day(iso: string) { return Number.isFinite(Date.parse(iso)) ? dayFormatter.format(new Date(iso)) : ""; }
export function classifyAccountingRows(rows: ReviewAppointment[]): Record<string, AccountingReview> {
  const result: Record<string, AccountingReview> = {};
  const buckets = new Map<string, ReviewAppointment[]>();
  for (const row of rows) {
    const reason = row.status === "cancelled" ? "Rendez-vous annulé — hors facturation" : nonPatientReason(row.title || `${row.last_name ?? ""} ${row.first_name ?? ""}`, row.comments);
    result[row.id] = { validation: reason ? "Exclu" : row.practitioner === "À vérifier" ? "À vérifier" : "OK", reason: reason ?? (row.practitioner === "À vérifier" ? "Praticienne à préciser" : "") };
    if (reason || !day(row.starts_at)) continue;
    const group = buckets.get(day(row.starts_at)) ?? [];
    group.push(row); buckets.set(day(row.starts_at), group);
  }
  for (const group of buckets.values()) {
    const retained: ReviewAppointment[] = [];
    for (const row of [...group].sort((a, b) => quality(b) - quality(a) || Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.id.localeCompare(b.id))) {
      const duplicate = retained.find(other => sameAccountingPatient(row, other));
      if (duplicate) result[row.id] = { validation: "Doublon", duplicateOf: duplicate.id, reason: isRawDoctoranytime(row) ? "Copie brute DoctorAnytime ; fiche complète retenue le même jour" : "Même patient et même journée — doublon à vérifier" };
      else retained.push(row);
    }
  }
  return result;
}

export function isRetainedCare(account: { performed: boolean; validation_status?: string | null }) {
  return account.performed && (!account.validation_status || account.validation_status === "OK");
}