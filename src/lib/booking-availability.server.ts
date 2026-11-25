import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { availabilitySlots } from './availability';
import { hasBookingCalendar } from './google-calendar.server';

import {
  brusselsToUtc,
  parseYmd,
  computeSlots,
  calendarEventBlocks,
  practitioners,
  upcomingDates,
  timeToMinutes,
  type BookingLocation,
  type Interval,
  type PractitionerId,
} from "./booking-rules";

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
  const { listEvents } = await import("./google-calendar.server");
  const events = await listEvents(
    new Date(dayStart - 86400000).toISOString(),
    new Date(dayEnd + 86400000).toISOString(),
  );
  const busy: Interval[] = events
    .filter((e) => calendarEventBlocks(e, practitioner))
    .filter((e) => !exclude?.eventId || e.id !== exclude.eventId)
    .map((e) => {
      if (e.start.date && e.end.date)
        return { start: brusselsToUtc(e.start.date, 0), end: brusselsToUtc(e.end.date, 0) };
      if (!e.start.dateTime || !e.end.dateTime)
        throw new Error("Événement incomplet dans l’agenda");
      // Fixed travel allowance around existing appointments for home visits.
      const pad = e.description?.includes("Lieu : À domicile") || e.summary?.includes('Domicile') ? 30 * 60000 : 0;
      return { start: Date.parse(e.start.dateTime) - pad, end: Date.parse(e.end.dateTime) + pad };
    });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: reserved, error } = await supabaseAdmin
    .from("bookings")
    .select("id,starts_at,ends_at,practitioner,location")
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
  const { listEvents } = await import("./google-calendar.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [hours, events, reservedRes, membersRes, windowsRes, resourceRes] = await Promise.all([
    openingHours(),
    listEvents(new Date(rangeStart).toISOString(), new Date(rangeEnd).toISOString()),
    supabaseAdmin
      .from("bookings")
      .select("id,starts_at,ends_at,practitioner,location")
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
  const busyByPractitioner = new Map<PractitionerId, Interval[]>();
  for (const practitioner of eligibleIds) {
    busyByPractitioner.set(
      practitioner,
      events
        .filter((e) => calendarEventBlocks(e, practitioner))
        .map((e) => {
          if (e.start.date && e.end.date)
            return { start: brusselsToUtc(e.start.date, 0), end: brusselsToUtc(e.end.date, 0) };
          if (!e.start.dateTime || !e.end.dateTime)
            throw new Error("Événement incomplet dans l’agenda");
          const pad = e.description?.includes("Lieu : À domicile") || e.summary?.includes("Domicile") ? 30 * 60000 : 0;
          return { start: Date.parse(e.start.dateTime) - pad, end: Date.parse(e.end.dateTime) + pad };
        }),
    );
  }
  for (const date of targetDates) {
    const [y, m, d] = parseYmd(date);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const h = hours.find((x) => x.weekday === weekday);
    const open = h?.is_open ? brusselsToUtc(date, timeToMinutes(h.open_time)) : null;
    const close = h?.is_open ? brusselsToUtc(date, timeToMinutes(h.close_time)) : null;
    const dayChoices: { start: number; practitioner: PractitionerId }[] = [];
    for (const practitioner of eligibleIds) {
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
