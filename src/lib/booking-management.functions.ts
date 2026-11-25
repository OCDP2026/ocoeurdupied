import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { dateSchema } from "./booking-schema";
import { practitioners } from "./booking-rules";
import { canReschedule, cancellationTerms, requiresDeposit } from "./cabinet-policy";
const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
const ALLOWED_CERT_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);
const certificateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  mimeType: z.string().refine((m) => ALLOWED_CERT_MIME.has(m), "Format de justificatif non pris en charge (PDF ou photo uniquement)."),
  base64: z.string().min(16).max(7_000_000),
});
function decodeBase64Bytes(base64: string): Uint8Array {
  const bin = atob(base64);
  if (bin.length > 5 * 1024 * 1024) throw new Error("Le justificatif dépasse 5 Mo.");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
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
        changeReason: z.string().trim().max(500).optional(),
        certificate: certificateSchema.optional(),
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
      b.practitioner === "Lucie" ? "lucie" : b.practitioner === "Peggy" ? "peggy" : b.practitioner === "Sophie" ? "sophie" : null;
    if (!practitioner) return { error: "Contactez le cabinet." };
    const terms = cancellationTerms(Date.parse(b.starts_at), Date.now(), b.deposit_paid_cents);
    if (data.action === "cancel" && terms.late && !data.acceptFee)
      return { error: "Veuillez accepter les conditions d’annulation tardive." };
    let certBytes: Uint8Array | null = null;
    if (data.action === "cancel" && data.certificate) {
      try {
        certBytes = decodeBase64Bytes(data.certificate.base64);
      } catch (e) {
        return { error: e instanceof Error ? e.message : "Le certificat médical n’est pas lisible." };
      }
    }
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
        change_reason: data.changeReason?.trim() || (data.action === "cancel" ? "Annulation par le patient" : "Modification par le patient"),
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
      const { archiveCancellationCertificate, patientDriveFolderUrl } = await import('./clinical-drive.server');
      let certificateArchived = false;
      let driveFolderUrl: string | null = null;
      if (data.action === 'cancel' && data.certificate && certBytes) {
        const archived = await archiveCancellationCertificate(
          { nom: b.last_name, prenom: b.first_name, naissance: b.birth_date },
          { name: data.certificate.name, mimeType: data.certificate.mimeType, bytes: certBytes },
          b.id,
        );
        certificateArchived = archived.archived;
        driveFolderUrl = archived.folderUrl;
      }
      if (!driveFolderUrl) {
        driveFolderUrl = await patientDriveFolderUrl({ nom: b.last_name, prenom: b.first_name, naissance: b.birth_date });
      }
      const { data: docs } = await supabaseAdmin
        .from('patient_documents')
        .select('kind,number')
        .eq('booking_id', b.id);
      const detailLines: string[] = [];
      if (data.changeReason?.trim()) detailLines.push(`Commentaire patient : ${data.changeReason.trim()}`);
      if (data.action === 'cancel' && data.certificate) {
        detailLines.push(certificateArchived ? `Certificat médical joint (${data.certificate.name}) et archivé dans le dossier patient Drive.` : `Certificat médical envoyé (${data.certificate.name}) — archivage Drive à vérifier.`);
      }
      if (b.deposit_paid_cents > 0) detailLines.push(`Acompte enregistré : ${(b.deposit_paid_cents / 100).toFixed(2)} €`);
      if (data.action === 'cancel' && terms.feeCents > 0) detailLines.push(`Frais d’annulation tardive applicables : ${(terms.feeCents / 100).toFixed(2)} € (sauf justificatif médical valide).`);
      if (docs?.length) {
        detailLines.push(`Documents liés au rendez-vous (archivés dans le dossier patient) : ${docs.map((d) => `${d.kind === 'invoice' ? 'Facture' : 'Reçu'} ${d.number}`).join(', ')}.`);
      }
      await notifyAgendaChange(
        data.action==='cancel'?'annulation':'modification',
        operation,
        practitioner,
        data.action==='cancel'||data.start===undefined?null:new Date(data.start).toISOString(),
        {
          patient: { lastName: b.last_name, firstName: b.first_name, birthDate: b.birth_date },
          ...(detailLines.length ? { details: detailLines.join('\n') } : {}),
          driveFolderUrl,
        },
      );
      return {
        ok: true,
        message:
          data.action === "cancel"
            ? `Votre rendez-vous est annulé.${certificateArchived ? " Votre certificat médical a bien été enregistré dans votre dossier." : ""}${terms.feeCents ? " Frais à régler au cabinet : 25 € (sauf certificat médical valide)." : terms.retainedDepositCents ? " Votre acompte de 20 € reste acquis au cabinet." : ""}${terms.late && !certificateArchived ? " Pour une exonération, envoyez votre certificat médical à info.ocdp@gmail.com sous 24 heures." : ""}`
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
        b.practitioner === "Lucie" ? "lucie" : b.practitioner === "Sophie" ? "sophie" : "peggy",
        (Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000,
        b.location === "domicile" ? "domicile" : "cabinet",
        { bookingId: b.id, eventId: b.calendar_event_id, ...(b.sector ? { sector: b.sector } : {}) },
      );
      return { slots: slots.filter((s) => s !== Date.parse(b.starts_at)) };
    } catch {
      return { slots: [] as number[], error: "Les disponibilités ne peuvent pas être chargées pour le moment." };
    }
  });
