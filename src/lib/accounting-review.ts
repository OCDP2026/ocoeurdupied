import { normalizeIdentityTokens, samePatientIdentity } from './patient-identity';

/** Accounting classification only: never merge clinical identities or change assignments. */
export type AccountingValidation = "OK" | "À vérifier" | "Doublon" | "Exclu";
export type ReviewAppointment = {
  id: string; starts_at: string; last_name?: string; first_name?: string;
  title?: string | undefined; comments?: string | undefined; practitioner?: string | undefined; status?: string | undefined;
  birth_date?: string | null | undefined; address?: string | undefined; phone?: string | undefined; email?: string | null | undefined;
};
export type AccountingReview = { validation: AccountingValidation; reason: string; duplicateOf?: string };
export const validationOptions: AccountingValidation[] = ["OK", "À vérifier", "Doublon", "Exclu"];
export function normalizeIdentity(text: string): string[] {
  return normalizeIdentityTokens(text.split(/\s*\/\s*(?:phone|email)\s*:/i)[0] ?? '');
}
function norm(text: string) { return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
const HOLIDAY_PHRASE = /\b(assomption|fete nationale|fetes? des peres|fetes? des meres|pentecote|lundi de pentecote|ascension|jour apres l ascension|fete du travail|toussaint|armistice|halloween|heure d hiver|heure d ete|nouvel an|jour de l an|paques|lundi de paques|dimanche de paques|vendredi saint|jeudi saint|epiphanie|saint sylvestre|saint nicolas|saint valentin|veille de noel|lendemain de noel|jour de noel|reveillon de noel)\b/;
const EXACT_NOEL = /^(la veille de |le lendemain de |veille de |lendemain de |jour de |reveillon de |joyeux )?noel$/;
const EXPLICIT_TEST_LABEL = /^(?:(?:test|tests)(?:\s+(?:test|tests|\d+|de\s+facturation|facturation|agenda|compta|rdv|email|verification|lovable|peggy|lucie|sophie|gsm|essai|a\s+completer))*|\d+\s+test(?:\s+\d+)*|(?:facturation|agenda|compta|rdv|verification)\s+(?:de\s+)?test(?:\s+(?:lovable|email|peggy|lucie|sophie|\d+))*|verification\s+lovable\s+test)$/;
const INTERNAL_BILLING_LABEL = /^(?:(?:peggy|pegi|lucie|sophie|so|o ?cdp|ocdp|et)\s+)*facturation(?:\s+(?:peggy|pegi|lucie|sophie|so|o ?cdp|ocdp|et))*$/;
const OFF_OR_INTERNAL_TEXT = /\b(indisponib\w*|off|reunion\w*|teteauxpieds|halloween)\b/;
const OCDP_AGENDA_TEXT = /\b(o ?cdp agenda|ocoeurdupied agenda|la toussaint|l armistice|heure d hiver)\b/;
/** True when a label represents a Belgian public holiday, feast day, or calendar marker (never matches real names like Noelle). */
export function isCalendarHolidayLabel(label: string): boolean {
  const cleaned = norm(label);
  if (!cleaned) return false;
  return HOLIDAY_PHRASE.test(cleaned) || EXACT_NOEL.test(cleaned);
}
/** True when an entry is a practitioner Off, unavailability, meeting, leave, holiday, or internal agenda marker that must never appear in Ma compta. */
export function isAccountingExcludedMarker(label: string, comments = ""): boolean {
  if (isCalendarHolidayLabel(label) || HOLIDAY_PHRASE.test(norm(comments))) return true;
  const labelNorm = norm(label.replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+/gi, ""));
  const text = norm(`${label} ${comments}`.replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+/gi, ""));
  if (OFF_OR_INTERNAL_TEXT.test(text) || OCDP_AGENDA_TEXT.test(text)) return true;
  if (INTERNAL_BILLING_LABEL.test(labelNorm)) return true;
  if (/\b(conge\w*|vacances)\b/.test(labelNorm)) return true;
  return false;
}
export function nonPatientReason(label: string, comments = ""): string | null {
  if (isCalendarHolidayLabel(label) || HOLIDAY_PHRASE.test(norm(comments))) return "Jour férié ou repère calendaire — hors facturation";
  const labelNorm = norm(label.replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+/gi, ""));
  const text = norm(`${label} ${comments}`.replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+/gi, ""));
  if (EXPLICIT_TEST_LABEL.test(labelNorm)) return "Repère de test — hors facturation";
  if (OFF_OR_INTERNAL_TEXT.test(text) || OCDP_AGENDA_TEXT.test(text) || INTERNAL_BILLING_LABEL.test(labelNorm)) {
    return "Repère interne, annulation ou indisponibilité — hors facturation";
  }
  if (/^(doctor\s*anytime|doctoranytime)$/.test(labelNorm) || /^doctor\s*anytime$/.test(text)) return "DoctorAnytime sans identité patient";
  if (/\b(conge\w*|vacances|anniversaire|personnel|personnelle|pause|courses|dentiste|coiffeur)\b/.test(labelNorm)) return "Ligne personnelle — hors facturation";
  if (/\bannul\w*\b/.test(text)) return "Annulation — hors facturation";
  return null;
}
export function sameAccountingPatient(a: ReviewAppointment, b: ReviewAppointment): boolean {
  return samePatientIdentity(a, b);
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