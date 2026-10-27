import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  BASE_CARE, brusselsToUtc, careDuration, careExtras, computeSlots, eventBlocks, formatDateLong, formatTime,
  practitioners, referralOptions, timeToMinutes, type Interval, type PractitionerId,
} from "./booking-rules";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
  });
}

async function openingHours() {
  const { data, error } = await publicClient().from("opening_hours").select("weekday, is_open, open_time, close_time").order("weekday");
  if (error) throw new Error("Horaires indisponibles");
  return data;
}

const practitionerIds = practitioners.map((p) => p.id) as [PractitionerId, ...PractitionerId[]];
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function freeSlots(date: string, practitioner: PractitionerId, duration: number) {
  const hours = await openingHours();
  const [y, m, d] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const h = hours.find((x) => x.weekday === weekday);
  if (!h?.is_open) return [];
  const dayStart = brusselsToUtc(date, 0), dayEnd = brusselsToUtc(date, 24 * 60);
  const open = brusselsToUtc(date, timeToMinutes(h.open_time)), close = brusselsToUtc(date, timeToMinutes(h.close_time));
  const { listEvents } = await import("./google-calendar.server");
  const events = await listEvents(new Date(dayStart).toISOString(), new Date(dayEnd).toISOString());
  const busy: Interval[] = events.filter((e) => eventBlocks(e.colorId, practitioner)).map((e) => {
    if (e.start.date) return { start: dayStart, end: dayEnd };
    return { start: Date.parse(e.start.dateTime!), end: Date.parse(e.end.dateTime!) };
  });
  return computeSlots(open, close, duration, busy, Date.now());
}

export const getOpenWeekdays = createServerFn({ method: "GET" }).handler(async () => {
  const hours = await openingHours();
  return hours.filter((h) => h.is_open).map((h) => h.weekday);
});

export const getSlots = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ date: dateSchema, practitioner: z.enum(practitionerIds), extras: z.array(z.string()).max(10) }).parse(d))
  .handler(async ({ data }) => {
    try {
      return { slots: await freeSlots(data.date, data.practitioner, careDuration(data.extras)), error: null as string | null };
    } catch (e) {
      console.error(e);
      return { slots: [] as number[], error: "Les disponibilités ne peuvent pas être chargées pour le moment." };
    }
  });

const bookingSchema = z.object({
  practitioner: z.enum(practitionerIds),
  location: z.enum(["cabinet", "domicile"]),
  extras: z.array(z.enum(careExtras.map((e) => e.id) as [string, ...string[]])).max(10),
  date: dateSchema,
  start: z.number().int(),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  birthDate: dateSchema,
  address: z.string().trim().min(5).max(250),
  phone: z.string().trim().regex(/^[+0-9 ()./-]{8,20}$/),
  email: z.string().trim().email().max(255).optional().or(z.literal("")),
  referral: z.enum(referralOptions),
  referralOther: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
}).refine((d) => d.referral !== "Autre" || (d.referralOther && d.referralOther.length > 1), { message: "Précisez", path: ["referralOther"] })
  .refine((d) => d.birthDate < new Date().toISOString().slice(0, 10), { path: ["birthDate"] });

export const createBooking = createServerFn({ method: "POST" })
  .inputValidator((d) => bookingSchema.parse(d))
  .handler(async ({ data }) => {
    const duration = careDuration(data.extras);
    const slots = await freeSlots(data.date, data.practitioner, duration);
    if (!slots.includes(data.start)) return { ok: false as const, error: "Ce créneau vient d’être pris. Choisissez-en un autre." };
    const p = practitioners.find((x) => x.id === data.practitioner)!;
    const end = data.start + duration * 60000;
    const care = [BASE_CARE.label, ...careExtras.filter((e) => data.extras.includes(e.id)).map((e) => e.label)].join(" + ");
    const referral = data.referral === "Autre" ? `Autre : ${data.referralOther}` : data.referral;
    const description = [
      `Réservé en ligne — ${p.name}`, `Lieu : ${data.location === "cabinet" ? "Cabinet (Meise)" : "À domicile"}`, `Soin : ${care}`,
      `Patient : ${data.firstName} ${data.lastName}`, `Né(e) le : ${data.birthDate}`, `Adresse : ${data.address}`, `Tél : ${data.phone}`,
      data.email ? `E-mail : ${data.email}` : "", `Nous a connus via : ${referral}`, data.notes ? `Remarque : ${data.notes}` : "",
    ].filter(Boolean).join("\n");
    const { insertEvent } = await import("./google-calendar.server");
    const event = await insertEvent({
      summary: `${p.name} — ${data.firstName} ${data.lastName} (${data.location === "cabinet" ? "cabinet" : "domicile"})`,
      description, colorId: p.bookingColorId,
      location: data.location === "domicile" ? data.address : "Eeuwfeestlaan 6, 1860 Meise",
      start: { dateTime: new Date(data.start).toISOString(), timeZone: "Europe/Brussels" },
      end: { dateTime: new Date(end).toISOString(), timeZone: "Europe/Brussels" },
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("bookings").insert({
      practitioner: p.name, location: data.location, care, starts_at: new Date(data.start).toISOString(), ends_at: new Date(end).toISOString(),
      first_name: data.firstName, last_name: data.lastName, birth_date: data.birthDate, address: data.address, phone: data.phone,
      email: data.email || null, referral: data.referral, referral_other: data.referralOther || null, notes: data.notes || null, calendar_event_id: event.id,
    });
    if (error) console.error("booking insert failed", error);
    return { ok: true as const, summary: `${formatDateLong(data.start)} à ${formatTime(data.start)} avec ${p.name}` };
  });

// ---- Espace équipe ----
export const getTeamData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) return { isAdmin: false, hours: [], bookings: [] };
    const [{ data: hours }, { data: bookings }] = await Promise.all([
      context.supabase.from("opening_hours").select("*").order("weekday"),
      context.supabase.from("bookings").select("*").order("starts_at", { ascending: false }).limit(200),
    ]);
    return { isAdmin: true, hours: hours ?? [], bookings: bookings ?? [] };
  });

export const updateHours = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.array(z.object({ weekday: z.number().int().min(0).max(6), is_open: z.boolean(), open_time: z.string().regex(/^\d{2}:\d{2}/), close_time: z.string().regex(/^\d{2}:\d{2}/) })).length(7).parse(d))
  .handler(async ({ data, context }) => {
    for (const h of data) {
      if (h.is_open && h.open_time.slice(0, 5) >= h.close_time.slice(0, 5)) throw new Error("L’heure de fin doit suivre l’heure de début.");
      const { error } = await context.supabase.from("opening_hours").update({ is_open: h.is_open, open_time: h.open_time, close_time: h.close_time, updated_at: new Date().toISOString() }).eq("weekday", h.weekday);
      if (error) throw new Error("Enregistrement refusé");
    }
    return { ok: true };
  });
