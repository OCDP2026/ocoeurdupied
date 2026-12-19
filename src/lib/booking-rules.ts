// Browser-safe booking rules shared by the booking page and the server.
export const BOOKING_TZ = "Europe/Brussels";

export const practitioners = [
  { id: "lucie", name: "Lucie", colorIds: ["3", "1"], bookingColorId: "3" },
  { id: "peggy", name: "Peggy", colorIds: ["5"], bookingColorId: "5" },
  { id: "sophie", name: "Sophie", colorIds: ["7", "9"], bookingColorId: "7" },
] as const;
export type PractitionerId = (typeof practitioners)[number]["id"];
// Sophie is bookable only from the team space, never on the public website.
export const patientPractitioners = practitioners.filter((p) => p.id !== "sophie");
export type BookingLocation = "cabinet" | "domicile";
export const ONLINE_CONFIRMATION_READY = true;

/** Black (Graphite) = annulé / lapin : le créneau redevient libre. */
export const IGNORED_COLOR_IDS = ["8"];

export const BASE_CARE = { label: "Soin de pédicurie médicale spécialisée", minutes: 45 };
export const careExtras = [
  { id: "incarne", label: "Ongle incarné", minutes: 15 },
  { id: "hyperkeratose", label: "Cors, durillons, crevasses (hyperkératoses sévères)", minutes: 15 },
  { id: "risque", label: "Pied à risques / patient diabétique", minutes: 15 },
  { id: "orthonyxie", label: "Orthonyxie (correction de l’ongle)", minutes: 20 },
  { id: "pansement", label: "Pansement", minutes: 10 },
] as const;

export const consultationReasons = [
  { id: "generale", label: "Consultation générale" },
  { id: "incarne", label: "Ongle incarné" },
  { id: "diabete", label: "Pied diabétique" },
  { id: "mycoses", label: "Mycoses" },
  { id: "hyperkeratose", label: "Cors, durillons, callosités ou crevasses" },
  { id: "orthonyxie", label: "Correction de l’ongle (orthonyxie)" },
  { id: "pansement", label: "Pansement" },
  { id: "autre", label: "Autre" },
] as const;

export function bookingBuffer(location: BookingLocation) {
  // Home reservations include a fixed allowance, not route-based travel.
  return location === "cabinet" ? 0 : 15;
}

export const referralOptions = ["Doctoranytime", "Site ocoeurdupied.be", "Google", "Infirmier", "Médecin", "Bouche-à-oreille", "Carte de visite", "Autre"] as const;
/** Team-encoded appointments default to Doctoranytime, where most of them come from. */
export const TEAM_DEFAULT_REFERRAL = "Doctoranytime" as const;
export function referralChoice(value: string | null | undefined): (typeof referralOptions)[number] | "" {
  return (referralOptions as readonly string[]).includes(value ?? "") ? (value as (typeof referralOptions)[number]) : "";
}

export const CABINET_BLOCK_MINUTES = 60;
export const DOMICILE_BLOCK_MINUTES = 90;
export const SLOT_STEP_MIN = CABINET_BLOCK_MINUTES;
export const MIN_LEAD_MIN = 120;
// One year ahead, so gift vouchers can be booked for any date within 12 months.
export const BOOKING_WINDOW_DAYS = 365;

export function careDuration(_reasonIds: readonly string[] = []) {
  return BASE_CARE.minutes;
}

export function appointmentDuration(location: BookingLocation) {
  return location === "cabinet" ? CABINET_BLOCK_MINUTES : DOMICILE_BLOCK_MINUTES;
}

/** Does a calendar event with this color block the given practitioner? */
export function eventBlocks(colorId: string | undefined | null, practitionerId: PractitionerId) {
  if (colorId && IGNORED_COLOR_IDS.includes(colorId)) return false;
  const owner = practitioners.find((p) => colorId && (p.colorIds as readonly string[]).includes(colorId));
  if (owner) return owner.id === practitionerId;
  return true; // jours off, réunions, sans couleur : bloquent tout le monde
}

export type Interval = { start: number; end: number };

/** Dedicated calendars identify the owner; team off/meeting colors remain global. */
export function calendarEventBlocks(event: { colorId?: string; practitioner?: PractitionerId; summary?: string | null }, practitioner: PractitionerId) {
  if (event.colorId === "8") return false;
  // A personal "<Name> Off" entry in the shared agenda only blocks that person, whatever its colour.
  const offOwner = /^\s*(sophie|lucie|peggy)\s+off\b/i.exec(event.summary ?? "")?.[1]?.toLowerCase();
  if (offOwner && !event.practitioner) return offOwner === practitioner;
  if (event.colorId && ["2", "10", "11"].includes(event.colorId)) return true;
  return event.practitioner ? event.practitioner === practitioner : eventBlocks(event.colorId, practitioner);
}

/** Free slot start times (ms) inside [open, close] avoiding busy intervals. */
export function computeSlots(open: number, close: number, durationMin: number, busy: Interval[], now: number) {
  const out: number[] = [];
  const dur = durationMin * 60000;
  const earliest = now + MIN_LEAD_MIN * 60000;
  const step = durationMin;
  for (let t = open; t + dur <= close; t += step * 60000) {
    if (t < earliest) continue;
    if (busy.some((b) => t < b.end && t + dur > b.start)) continue;
    out.push(t);
  }
  return out;
}

function offsetMinutes(utcMs: number) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: BOOKING_TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(utcMs));
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return (Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute")) - utcMs) / 60000;
}

/** "2026-11-03" + minutes since midnight (Brussels) -> UTC ms */
export function brusselsToUtc(date: string, minutes: number) {
  const [y, m, d] = parseYmd(date);
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  let ms = guess - offsetMinutes(guess) * 60000;
  ms = guess - offsetMinutes(ms) * 60000;
  return ms;
}

export function timeToMinutes(t: string) {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return h * 60 + m;
}

export function formatTime(ms: number) {
  return new Intl.DateTimeFormat("fr-BE", { timeZone: BOOKING_TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
}

export function formatDateLong(ms: number) {
  return new Intl.DateTimeFormat("fr-BE", { timeZone: BOOKING_TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(ms));
}

/** Upcoming local dates (YYYY-MM-DD) with their weekday (0 = dimanche). */
export function upcomingDates(now: number, days = BOOKING_WINDOW_DAYS) {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: BOOKING_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
  const out: { date: string; weekday: number }[] = [];
  for (let i = 0; i < days; i++) {
    const date = fmt.format(new Date(now + i * 86400000));
    if (out.some((o) => o.date === date)) continue;
    const [y, m, d] = parseYmd(date);
    out.push({ date, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() });
  }
  return out;
}

/** "YYYY-MM-DD" -> [year, month, day] as numbers. */
export function parseYmd(date: string): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = date.split("-").map(Number);
  return [y, m, d];
}
