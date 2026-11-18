import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { dateSchema } from "./booking-schema";
import { practitioners } from "./booking-rules";
import { canReschedule, cancellationTerms, requiresDeposit } from "./cabinet-policy";
const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export async function hashToken(token: string) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))),
  )
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
}
export const getManagedBooking = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: tokenSchema }).parse(d))
  .handler(async ({ data }) => {
    const hash = await hashToken(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: b, error } = await supabaseAdmin
      .from("bookings")
      .select(
        "starts_at,ends_at,practitioner,location,status,deposit_paid_cents,cancellation_fee_cents,medical_deadline",
      )
      .eq("management_token_hash", hash)
      .maybeSingle();
    if (error || !b) return { error: "Ce lien est invalide. Contactez le 0476 79 43 09." };
    return { booking: b };
  });
export const changeManagedBooking = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token: tokenSchema,
        action: z.enum(["cancel", "reschedule"]),
        date: dateSchema.optional(),
        start: z.number().int().optional(),
        acceptFee: z.boolean().default(false),
        changeReason:z.string().trim().min(1).max(500),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const hash = await hashToken(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: b } = await supabaseAdmin
      .from("bookings")
      .select("*")
      .eq("management_token_hash", hash)
      .maybeSingle();
    if (
      !b ||
      b.status !== "confirmed" ||
      !b.calendar_event_id ||
      Date.parse(b.starts_at) <= Date.now()
    )
      return {
        error: "Ce rendez-vous ne peut pas être modifié en ligne. Appelez le 0476 79 43 09.",
      };
    const practitioner =
      b.practitioner === "Lucie" ? "lucie" : b.practitioner === "Peggy" ? "peggy" : null;
    if (!practitioner) return { error: "Contactez le cabinet." };
    const terms = cancellationTerms(Date.parse(b.starts_at), Date.now(), b.deposit_paid_cents);
    if (data.action === "cancel" && terms.late && !data.acceptFee)
      return { error: "Veuillez accepter les conditions d’annulation tardive." };
    if (data.action === "reschedule") {
      if (!canReschedule(Date.parse(b.starts_at), Date.now()))
        return {
          error: "À moins de 24 heures, une modification nécessite un appel au 0476 79 43 09.",
        };
      if (!data.date || data.start === undefined)
        return { error: "Choisissez une date et une heure." };
      if (requiresDeposit(data.start, Date.now()))
        return {
          error:
            "Pour déplacer votre rendez-vous à moins de 24 heures, appelez le cabinet : un acompte de 20 € est requis.",
        };
      const { freeSlots } = await import("./booking-availability.server");
      const slots = await freeSlots(
        data.date,
        practitioner,
        (Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000,
        b.location === "domicile" ? "domicile" : "cabinet",
        { bookingId: b.id, eventId: b.calendar_event_id, ...(b.sector ? { sector: b.sector } : {}) },
      );
      if (!slots.includes(data.start)) return { error: "Ce créneau n’est plus disponible." };
    }
    const operation = crypto.randomUUID();
    const { data: locked, error: lockError } = await supabaseAdmin
      .from("bookings")
      .update({
        last_actor_name: "Patient (lien personnel)",
        change_reason:data.changeReason,
        last_actor_id: null,
        change_original_start: b.starts_at,
        operation_id: operation,
        status: "changing",
        ...(data.action === "reschedule" && data.start !== undefined
          ? {
              starts_at: new Date(data.start).toISOString(),
              ends_at: new Date(
                data.start + Date.parse(b.ends_at) - Date.parse(b.starts_at),
              ).toISOString(),
            }
          : {}),
      })
      .eq("id", b.id)
      .eq("status", "confirmed")
      .is("operation_id", null)
      .select("id")
      .maybeSingle();
    if (lockError || !locked)
      return { error: "Ce créneau ne peut plus être modifié. Contactez le cabinet." };
    try {
      const {calendarDossierFields}=await import('./calendar-dossier.server');
      const { patchEvent, copyMovedEvent } = await import("./google-calendar.server");
      let eventId=b.calendar_event_id;
      if(data.action==='reschedule') {
        await patchEvent(practitioner,b.calendar_event_id,{transparency:'transparent',colorId:'8'});
        eventId=await copyMovedEvent(practitioner,b.calendar_event_id,practitioner,{id:operation.replaceAll('-',''),colorId:practitioners.find(p=>p.id===practitioner)?.bookingColorId,...await calendarDossierFields(b.id,{firstName:b.first_name,lastName:b.last_name,birthDate:b.birth_date,phone:b.phone,email:b.email??'',address:b.address,sector:b.sector}),start:{dateTime:new Date(data.start??0).toISOString(),timeZone:'Europe/Brussels'},end:{dateTime:new Date((data.start??0)+Date.parse(b.ends_at)-Date.parse(b.starts_at)).toISOString(),timeZone:'Europe/Brussels'}});
      }
      if(data.action==='cancel')
      await patchEvent(
        practitioner,
        b.calendar_event_id,
        data.action === "cancel"
          ? { transparency: "transparent", colorId: "8" }
          : {
              ...await calendarDossierFields(b.id,{firstName:b.first_name,lastName:b.last_name,birthDate:b.birth_date,phone:b.phone,email:b.email??'',address:b.address,sector:b.sector}),
              start: {
                dateTime: new Date(data.start ?? 0).toISOString(),
                timeZone: "Europe/Brussels",
              },
              end: {
                dateTime: new Date(
                  (data.start ?? 0) + Date.parse(b.ends_at) - Date.parse(b.starts_at),
                ).toISOString(),
                timeZone: "Europe/Brussels",
              },
            },
      );
      const { error } = await supabaseAdmin
        .from("bookings")
        .update(
          data.action === "cancel"
            ? {
                status: "cancelled",
                cancelled_at: new Date().toISOString(),
                cancellation_fee_cents: terms.feeCents,
                medical_deadline: terms.medicalDeadline
                  ? new Date(terms.medicalDeadline).toISOString()
                  : null,
                operation_id: null,
              }
            : {
                status: "confirmed",
                calendar_event_id:eventId,
                operation_id: null,
                rescheduled_at: new Date().toISOString(),
                reschedule_count: ((b as { reschedule_count?: number }).reschedule_count ?? 0) + 1,
              },
        )
        .eq("id", b.id)
        .eq("operation_id", operation);
      if (error) throw error;
      if (b.email) {
        try {
          const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
          const { formatDateLong, formatTime } = await import("./booking-rules");
          const when = data.action === "cancel" ? Date.parse(b.starts_at) : (data.start ?? 0);
          await sendTemplateEmail("booking-update", b.email, {
            templateData: {
              firstName: b.first_name,
              kind: data.action === "cancel" ? "annulation" : "modification",
              summary: `${formatDateLong(when)} à ${formatTime(when)} avec ${b.practitioner}`,
              manageUrl:
                data.action === "cancel"
                  ? undefined
                  : `https://ocoeurdupied.be/gerer-rendez-vous#cle=${data.token}`,
              details:
                data.action === "cancel" && terms.feeCents
                  ? "Annulation à moins de 24 heures : des frais de 25 € sont dus, sauf justificatif médical envoyé à info.ocdp@gmail.com sous 24 heures."
                  : undefined,
            },
            idempotencyKey: `booking-update-${operation}`,
          });
        } catch (mailError) {
          console.error("Update email failed", mailError);
        }
      }
      const {notifyAgendaChange}=await import('./agenda-notification.server');
      await notifyAgendaChange(data.action==='cancel'?'annulation':'modification',operation,practitioner,data.action==='cancel'||data.start===undefined?null:new Date(data.start).toISOString());
      return {
        ok: true,
        message:
          data.action === "cancel"
            ? `Votre rendez-vous est annulé.${terms.feeCents ? " Frais à régler au cabinet : 25 €." : terms.retainedDepositCents ? " Votre acompte de 20 € reste acquis au cabinet." : ""}${terms.late ? " Pour une exonération, envoyez votre justificatif à info.ocdp@gmail.com sous 24 heures." : ""}`
            : "La date et l’heure de votre rendez-vous ont été mises à jour.",
      };
    } catch {
      return {
        error:
          "La mise à jour n’a pas pu être vérifiée. Ne recommencez pas : appelez le 0476 79 43 09.",
      };
    }
  });

export const getManagedSlots = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({ token: z.string().min(20).max(200), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const hash = await hashToken(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: b } = await supabaseAdmin
      .from("bookings")
      .select("id,calendar_event_id,starts_at,ends_at,practitioner,location,status,sector")
      .eq("management_token_hash", hash)
      .maybeSingle();
    if (!b || b.status !== "confirmed") return { slots: [] as number[], error: "Lien invalide." };
    const { freeSlots } = await import("./booking-availability.server");
    try {
      const slots = await freeSlots(
        data.date,
        b.practitioner === "Lucie" ? "lucie" : "peggy",
        (Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000,
        b.location === "domicile" ? "domicile" : "cabinet",
        { bookingId: b.id, eventId: b.calendar_event_id, ...(b.sector ? { sector: b.sector } : {}) },
      );
      return { slots: slots.filter((s) => s !== Date.parse(b.starts_at)) };
    } catch {
      return { slots: [] as number[], error: "Les disponibilités ne peuvent pas être chargées pour le moment." };
    }
  });
