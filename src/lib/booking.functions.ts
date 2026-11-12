import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  BASE_CARE,
  formatDateLong,
  formatTime,
  practitioners,
  consultationReasons,
  appointmentDuration,
} from "./booking-rules";
import { requiresDeposit } from "./cabinet-policy";
import { bookingSchema, dateSchema, patientPractitionerIds } from "./booking-schema";

export const getOpenWeekdays = createServerFn({ method: "GET" }).handler(async () => {
  const { openingHours } = await import("./booking-availability.server");
  const hours = await openingHours();
  return hours.filter((h) => h.is_open).map((h) => h.weekday);
});

export const getSlots = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        date: dateSchema,
        practitioner: z.enum(patientPractitionerIds),
        location: z.enum(["cabinet", "domicile"]),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    try {
      const { freeSlots } = await import("./booking-availability.server");
      return {
        slots: await freeSlots(
          data.date,
          data.practitioner,
          appointmentDuration(data.location),
          data.location,
        ),
        error: null as string | null,
      };
    } catch (e) {
      console.error(e);
      return {
        slots: [] as number[],
        error: "Les disponibilités ne peuvent pas être chargées pour le moment.",
      };
    }
  });

export const createBooking = createServerFn({ method: "POST" })
  .inputValidator((d) => bookingSchema.parse(d))
  .handler(async ({ data }) => {
    if (requiresDeposit(data.start, Date.now()))
      return {
        ok: false as const,
        error:
          "Un acompte de 20 € est obligatoire pour ce créneau. Les paiements réels ne sont pas encore activés : appelez le 0476 79 43 09.",
      };
    const duration = appointmentDuration(data.location);
    const { freeSlots } = await import("./booking-availability.server");
    const slots = await freeSlots(data.date, data.practitioner, duration, data.location);
    if (!slots.includes(data.start))
      return { ok: false as const, error: "Ce créneau vient d’être pris. Choisissez-en un autre." };
    const p = practitioners.find((x) => x.id === data.practitioner);
    if (!p) throw new Error("Praticienne inconnue");
    const end = data.start + duration * 60000;
    const address =
      data.location === "domicile"
        ? `${data.street}, ${data.postalCode} ${data.city}`
        : "Cabinet (Meise)";
    const care = [
      BASE_CARE.label,
      ...consultationReasons
        .filter((r) => data.reasons.includes(r.id))
        .map((r) => (r.id === "autre" ? `Autre : ${data.reasonOther}` : r.label)),
    ].join(" — ");
    const referral = !data.referral
      ? "Non précisé"
      : data.referral === "Autre"
        ? `Autre : ${data.referralOther}`
        : data.referral;
    const description = [
      `Réservé en ligne — ${p.name}`,
      `Lieu : ${data.location === "cabinet" ? "Cabinet (Meise)" : "À domicile"}`,
      `Soin : ${care}`,
      `Patient : ${data.firstName} ${data.lastName}`,
      `Né(e) le : ${data.birthDate}`,
      `Adresse : ${address}`,
      `Tél : ${data.phone}`,
      data.email ? `E-mail : ${data.email}` : "",
      `Nous a connus via : ${referral}`,
      data.notes ? `Remarque : ${data.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    const { insertEvent } = await import("./google-calendar.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const managementToken = Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
    const managementHash = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(managementToken)),
      ),
    )
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
    const { data: reservation, error: reserveError } = await supabaseAdmin
      .from("bookings")
      .insert({
        last_actor_name: "Patient (réservation en ligne)",
        management_token_hash: managementHash,
        terms_accepted_at: new Date().toISOString(),
        practitioner: p.name,
        location: data.location,
        care,
        starts_at: new Date(data.start).toISOString(),
        ends_at: new Date(end).toISOString(),
        first_name: data.firstName,
        last_name: data.lastName,
        birth_date: data.birthDate,
        address,
        phone: data.phone,
        email: data.email,
        referral: data.referral || "Non précisé",
        referral_other: data.referralOther || null,
        notes: data.notes || null,
      })
      .select("id")
      .single();
    if (reserveError || !reservation) {
      console.error("Booking reservation failed", reserveError);
      return {
        ok: false as const,
        error: "Ce créneau ne peut plus être réservé. Choisissez un autre horaire.",
      };
    }
    try {
      const event = await insertEvent(p.id, {
        id: reservation.id.replaceAll("-", ""),
        summary: `${p.name} — ${data.firstName} ${data.lastName} (${data.location === "cabinet" ? "Cabinet" : "Domicile"})`,
        description,
        colorId: p.bookingColorId,
        location: data.location === "domicile" ? address : "Eeuwfeestlaan 6, 1860 Meise",
        start: { dateTime: new Date(data.start).toISOString(), timeZone: "Europe/Brussels" },
        end: { dateTime: new Date(end).toISOString(), timeZone: "Europe/Brussels" },
      });
      const { error } = await supabaseAdmin
        .from("bookings")
        .update({ calendar_event_id: event.id })
        .eq("id", reservation.id);
      if (error) throw new Error("La confirmation doit être vérifiée par le cabinet.");
      try {
        const { getRequest } = await import("@tanstack/react-start/server");
        const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
        await sendTemplateEmail("booking-confirmation", data.email, {
          templateData: {
            firstName: data.firstName,
            summary: `${formatDateLong(data.start)} à ${formatTime(data.start)} avec ${p.name}`,
            location:
              data.location === "cabinet"
                ? "Cabinet, Eeuwfeestlaan 6, 1860 Meise"
                : `À domicile, ${address}`,
            manageUrl: `${new URL(getRequest().url).origin}/gerer-rendez-vous#cle=${managementToken}`,
          },
          idempotencyKey: `booking-confirmation-${reservation.id}`,
        });
      } catch (mailError) {
        // The booking is confirmed; the page still shows the private link.
        console.error("Confirmation email failed", mailError);
      }
      return {
        ok: true as const,
        managementToken,
        summary: `${formatDateLong(data.start)} à ${formatTime(data.start)} avec ${p.name}`,
      };
    } catch (error) {
      // Keep the reservation on ambiguous network failures to prevent duplicates.
      console.error("Calendar confirmation failed", error);
      return {
        ok: false as const,
        error:
          "La confirmation n’a pas pu être vérifiée. Contactez le cabinet avant de réserver à nouveau.",
      };
    }
  });

// ---- Espace équipe ----
export const getTeamData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) return { isAdmin: false, hours: [], bookings: [] };
    const [{ data: hours }, { data: bookings }] = await Promise.all([
      context.supabase.from("opening_hours").select("*").order("weekday"),
      context.supabase
        .from("bookings")
        .select("*")
        .order("starts_at", { ascending: false })
        .limit(200),
    ]);
    return { isAdmin: true, hours: hours ?? [], bookings: bookings ?? [] };
  });

export const updateHours = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .array(
        z.object({
          weekday: z.number().int().min(0).max(6),
          is_open: z.boolean(),
          open_time: z.string().regex(/^\d{2}:\d{2}/),
          close_time: z.string().regex(/^\d{2}:\d{2}/),
        }),
      )
      .length(7)
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    for (const h of data) {
      if (h.is_open && h.open_time.slice(0, 5) >= h.close_time.slice(0, 5))
        throw new Error("L’heure de fin doit suivre l’heure de début.");
      const { error } = await context.supabase
        .from("opening_hours")
        .update({
          is_open: h.is_open,
          open_time: h.open_time,
          close_time: h.close_time,
          updated_at: new Date().toISOString(),
        })
        .eq("weekday", h.weekday);
      if (error) throw new Error("Enregistrement refusé");
    }
    return { ok: true };
  });
