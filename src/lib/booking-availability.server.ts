import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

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
  exclude?: { bookingId?: string; eventId?: string | null },
) {
  if (!upcomingDates(Date.now()).some((day) => day.date === date)) return [];
  const hours = await openingHours();
  const [y, m, d] = parseYmd(date);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const h = hours.find((x) => x.weekday === weekday);
  if (!h?.is_open) return [];
  const dayStart = brusselsToUtc(date, 0),
    dayEnd = brusselsToUtc(date, 24 * 60);
  const open = brusselsToUtc(date, timeToMinutes(h.open_time)),
    close = brusselsToUtc(date, timeToMinutes(h.close_time));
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
      const pad =
        location === "domicile" || e.description?.includes("Lieu : À domicile") ? 15 * 60000 : 0;
      return { start: Date.parse(e.start.dateTime) - pad, end: Date.parse(e.end.dateTime) + pad };
    });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: reserved, error } = await supabaseAdmin
    .from("bookings")
    .select("id,starts_at,ends_at")
    .eq("practitioner", practitioners.find((p) => p.id === practitioner)?.name ?? "")
    .neq("status", "cancelled")
    .lt("starts_at", new Date(dayEnd).toISOString())
    .gt("ends_at", new Date(dayStart).toISOString());
  if (error) throw new Error("Réservations indisponibles");
  busy.push(
    ...(reserved ?? []).filter((b) => b.id !== exclude?.bookingId).map((b) => ({
      start: Date.parse(b.starts_at),
      end: Date.parse(b.ends_at),
    })),
  );
  return computeSlots(open, close, duration, busy, Date.now());
}
