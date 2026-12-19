import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { availabilitySlots, CABINET_BLOCK_MINUTES, DOMICILE_BLOCK_MINUTES, type BusyBlock } from './availability';
import { isCalendarUnavailability } from './external-calendar-policy';
import { hasBookingCalendar, type CalEvent } from './google-calendar.server';
import { sectorFromAddress } from './home-sectors';

import {
  brusselsToUtc,
  parseYmd,
  calendarEventBlocks,
  upcomingDates,
  timeToMinutes,
  type BookingLocation,
  type PractitionerId,
} from "./booking-rules";

function isHomeCalendarEvent(e: CalEvent): boolean {
  const desc = (e.description ?? "").toLowerCase();
  const sum = (e.summary ?? "").toLowerCase();
  const loc = (e.location ?? "").toLowerCase();
  if (desc.includes("lieu : à domicile") || desc.includes("à domicile") || sum.includes("domicile") || /\bz[1-8]\b/i.test(e.summary ?? "")) {
    return true;
  }
  if (loc && !loc.includes("eeuwfeestlaan") && !loc.includes("cabinet") && /\b[1-9]\d{3}\b/.test(loc)) {
    return true;
  }
  return false;
}

/** Calendar and owner only: never a title, a place or anything about a patient. */
function skipUnreadableEvent(e: CalEvent, motif: string) {
  console.error("Calendar event ignored", { calendar: `${e.calendarId ? "Google" : "iCal"} ${e.holiday ? "jours fériés" : e.practitioner ?? "central"}`, eventId: e.id, motif });
}

export function calendarBusyBlocks(events: CalEvent[], practitioner: PractitionerId, excludeEventId?: string | null): BusyBlock[] {
  const blocks: BusyBlock[] = [];
  for (const e of events) {
    if (!calendarEventBlocks(e, practitioner)) continue;
    if (excludeEventId && e.id === excludeEventId) continue;
    if (e.start?.date && e.end?.date) {
      blocks.push({ start: brusselsToUtc(e.start.date, 0), end: brusselsToUtc(e.end.date, 0) });
      continue;
    }
    // A date-only entry without end (TimeTree feeds publish holidays like this) covers that one day.
    if (e.start?.date && !e.end?.dateTime) {
      const startMs = brusselsToUtc(e.start.date, 0);
      blocks.push({ start: startMs, end: startMs + 24 * 3600000 });
      continue;
    }
    // One unreadable entry must not hide every date: skip it and leave a trace.
    if (!e.start?.dateTime || !e.end?.dateTime) {
      skipUnreadableEvent(e, !e.start?.dateTime ? "heure de début absente" : "heure de fin absente");
      continue;
    }
    const start = Date.parse(e.start.dateTime);
    const rawEnd = Date.parse(e.end.dateTime);
    if (!Number.isFinite(start) || !Number.isFinite(rawEnd)) {
      skipUnreadableEvent(e, !Number.isFinite(start) ? "heure de début illisible" : "heure de fin illisible");
      continue;
    }
    if (isCalendarUnavailability(e.summary ?? "")) {
      blocks.push({ start, end: rawEnd });
      continue;
    }
    const isHome = isHomeCalendarEvent(e);
    const minBlock = (isHome ? DOMICILE_BLOCK_MINUTES : CABINET_BLOCK_MINUTES) * 60000;
    const sector = isHome
      ? (sectorFromAddress(e.location ?? "") ?? sectorFromAddress(e.description ?? "") ?? sectorFromAddress(e.summary ?? ""))?.slug ?? null
      : null;
    blocks.push({ start, end: Math.max(rawEnd, start + minBlock), isHome, sector });
  }
  return blocks;
}

/**
 * "lookup" shows slots to choose from and tolerates an unreadable secondary source;
 * "confirm" is the check made before writing a reservation and refuses if any source cannot be read.
 */
export type SlotReadMode = "confirm" | "lookup";
async function readEvents(timeMin: string, timeMax: string, mode: SlotReadMode) {
  const calendar = await import("./google-calendar.server");
  if (mode === "lookup") return calendar.listEventsForLookup(timeMin, timeMax);
  return { events: await calendar.listEvents(timeMin, timeMax), unavailable: new Set<PractitionerId>() };
}

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Horaires indisponibles");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export async function openingHours() {
  const { data, error } = await publicClient()
    .from("opening_hours")
    .select("weekday, is_open, open_time, close_time")
    .order("weekday");
  if (error) throw new Error("Horaires indisponibles");
  return data;
}

export async function freeSlots(
  date: string,
  practitioner: PractitionerId,
  duration: number,
  location: BookingLocation,
  exclude?: { bookingId?: string; eventId?: string | null; sector?: string },
  mode: SlotReadMode = "confirm",
) {
  // Do not advertise an appointment that cannot be written to its connected calendar.
  if (!hasBookingCalendar(practitioner)) return [];
  if (!upcomingDates(Date.now()).some((day) => day.date === date)) return [];
  const hours = await openingHours();
  const [y, m, d] = parseYmd(date);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const h = hours.find((x) => x.weekday === weekday);
  const dayStart = brusselsToUtc(date, 0),
    dayEnd = brusselsToUtc(date, 24 * 60);
  const open = h?.is_open ? brusselsToUtc(date, timeToMinutes(h.open_time)) : null,
    close = h?.is_open ? brusselsToUtc(date, timeToMinutes(h.close_time)) : null;
  const { events, unavailable } = await readEvents(
    new Date(dayStart - 86400000).toISOString(),
    new Date(dayEnd + 86400000).toISOString(),
    mode,
  );
  if (unavailable.has(practitioner)) return [];
  const busy = calendarBusyBlocks(events, practitioner, exclude?.eventId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: reserved, error } = await supabaseAdmin
    .from("bookings")
    .select("id,starts_at,ends_at,practitioner,location,sector,address")
    .neq("status", "cancelled")
    .lt("starts_at", new Date(dayEnd + 86400000).toISOString())
    .gt("ends_at", new Date(dayStart - 86400000).toISOString());
  if (error) throw new Error("Réservations indisponibles");
  const [{ data: members, error: memberError }, { data: windows, error: windowError }, { data: resource, error: resourceError }] = await Promise.all([
    supabaseAdmin.from('team_members').select('id,display_name,is_public').eq('active',true),
    supabaseAdmin.from('availability_windows').select('*').eq('active',true),
    supabaseAdmin.from('cabinet_resources').select('capacity').eq('id','cabinet').maybeSingle(),
  ]);
  if (memberError || windowError || resourceError) throw new Error('Plages indisponibles');
  const member = members?.find(m => m.display_name.toLowerCase() === practitioner && (m.is_public || practitioner === 'sophie'));
  if (!member) return [];
  return availabilitySlots({ date, memberId: member.id, name: member.display_name, location, windows: windows ?? [], bookings: reserved ?? [], busy, duration, now: Date.now(), cabinetOpen: open, cabinetClose: close, capacity: resource?.capacity ?? 1, sector: exclude?.sector, excludeId: exclude?.bookingId });
}

/** Batched availability lookup over several dates with a single calendar & database read. */
export async function freeSlotsBatch(
  dates: string[],
  ids: PractitionerId[],
  duration: number,
  location: BookingLocation,
  sector?: string,
): Promise<Record<string, { start: number; practitioner: PractitionerId }[]>> {
  const validDates = new Set(upcomingDates(Date.now()).map((d) => d.date));
  const targetDates = [...new Set(dates)].filter((d) => validDates.has(d)).sort();
  const eligibleIds = ids.filter((id) => hasBookingCalendar(id));
  const out: Record<string, { start: number; practitioner: PractitionerId }[]> = Object.fromEntries(
    dates.map((d) => [d, []]),
  );
  if (!targetDates.length || !eligibleIds.length) return out;
  const first = targetDates[0]!;
  const last = targetDates[targetDates.length - 1]!;
  const rangeStart = brusselsToUtc(first, 0) - 86400000;
  const rangeEnd = brusselsToUtc(last, 24 * 60) + 86400000;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [hours, calendarRead, reservedRes, membersRes, windowsRes, resourceRes] = await Promise.all([
    openingHours(),
    // The team slot browser only displays choices; saving an appointment re-checks every source.
    readEvents(new Date(rangeStart).toISOString(), new Date(rangeEnd).toISOString(), "lookup"),
    supabaseAdmin
      .from("bookings")
      .select("id,starts_at,ends_at,practitioner,location,sector,address")
      .neq("status", "cancelled")
      .lt("starts_at", new Date(rangeEnd).toISOString())
      .gt("ends_at", new Date(rangeStart).toISOString()),
    supabaseAdmin.from("team_members").select("id,display_name,is_public").eq("active", true),
    supabaseAdmin.from("availability_windows").select("*").eq("active", true),
    supabaseAdmin.from("cabinet_resources").select("capacity").eq("id", "cabinet").maybeSingle(),
  ]);
  if (reservedRes.error) throw new Error("Réservations indisponibles");
  if (membersRes.error || windowsRes.error || resourceRes.error) throw new Error("Plages indisponibles");
  const now = Date.now();
  const capacity = resourceRes.data?.capacity ?? 1;
  const windows = windowsRes.data ?? [];
  const bookings = reservedRes.data ?? [];
  const { events, unavailable } = calendarRead;
  const readableIds = eligibleIds.filter((id) => !unavailable.has(id));
  const busyByPractitioner = new Map<PractitionerId, BusyBlock[]>();
  for (const practitioner of readableIds) {
    busyByPractitioner.set(practitioner, calendarBusyBlocks(events, practitioner));
  }
  for (const date of targetDates) {
    const [y, m, d] = parseYmd(date);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const h = hours.find((x) => x.weekday === weekday);
    const open = h?.is_open ? brusselsToUtc(date, timeToMinutes(h.open_time)) : null;
    const close = h?.is_open ? brusselsToUtc(date, timeToMinutes(h.close_time)) : null;
    const dayChoices: { start: number; practitioner: PractitionerId }[] = [];
    for (const practitioner of readableIds) {
      const member = membersRes.data?.find(
        (row) => row.display_name.toLowerCase() === practitioner && (row.is_public || practitioner === "sophie"),
      );
      if (!member) continue;
      const slots = availabilitySlots({
        date,
        memberId: member.id,
        name: member.display_name,
        location,
        windows,
        bookings,
        busy: busyByPractitioner.get(practitioner) ?? [],
        duration,
        now,
        cabinetOpen: open,
        cabinetClose: close,
        capacity,
        sector,
      });
      for (const start of slots) dayChoices.push({ start, practitioner });
    }
    dayChoices.sort((a, b) => a.start - b.start || a.practitioner.localeCompare(b.practitioner));
    out[date] = dayChoices;
  }
  return out;
}

/**
 * Same-time reassignment check: real overlap with the target practitioner's live Google events and
 * saved bookings, without re-imposing the newer 1 h minimum on appointments that already exist.
 */
export async function sameTimeReassignmentConflict(
  practitioner: PractitionerId,
  start: number,
  end: number,
  exclude: { bookingId: string; eventId?: string | null },
): Promise<boolean> {
  const { listEventsFresh } = await import("./google-calendar.server");
  const events = await listEventsFresh(new Date(start - 86400000).toISOString(), new Date(end + 86400000).toISOString());
  const calendarBusy = events
    .filter((e) => calendarEventBlocks(e, practitioner))
    .filter((e) => !exclude.eventId || ![e.id, e.id.replace(/ocdp$/, '')].includes(exclude.eventId))
    .some((e) => {
      const s = e.start.dateTime ? Date.parse(e.start.dateTime) : e.start.date ? brusselsToUtc(e.start.date, 0) : NaN;
      const f = e.end.dateTime ? Date.parse(e.end.dateTime) : e.end.date ? brusselsToUtc(e.end.date, 0) : NaN;
      return s < end && f > start;
    });
  if (calendarBusy) return true;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("bookings")
    .select("id,practitioner")
    .neq("status", "cancelled")
    .neq("id", exclude.bookingId)
    .is("purged_at", null)
    .lt("starts_at", new Date(end).toISOString())
    .gt("ends_at", new Date(start).toISOString());
  if (error) throw new Error("Réservations indisponibles");
  return (data ?? []).some((b) => b.practitioner.trim().toLowerCase() === practitioner);
}
