import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { classifyAccountingRows, nonPatientReason } from "./accounting-review";

const importRowSchema = z.object({
  rowNumber: z.number().int().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  startsAtIso: z.string().refine((v) => Number.isFinite(Date.parse(v))),
  endsAtIso: z.string().refine((v) => Number.isFinite(Date.parse(v))),
  takenAtLocal: z.string().max(40),
  practitioner: z.enum(["Peggy", "Lucie", "Sophie", "À vérifier"]),
  status: z.enum(["confirmed", "cancelled"]),
  location: z.enum(["cabinet", "domicile"]),
  lastName: z.string().max(120),
  firstName: z.string().max(120),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  address: z.string().max(400),
  sector: z.string().max(80),
  phone: z.string().max(50).default(""),
  email: z.string().max(200).default(""),
  comments: z.string().max(4000),
  referral: z.enum(["Doctoranytime", "Import TimeTree"]),
  amountCents: z.number().int().min(0).max(10000000),
  validationStatus: z.enum(["OK", "À vérifier", "Doublon", "Exclu"]).optional(),
  reviewManual: z.boolean().optional(),
  commissionPercent: z.number().min(0).max(100).default(20),
  photoUrls: z.array(z.string().max(2000)).max(30),
  needsReview: z.boolean(),
  reviewReasons: z.array(z.string().max(300)).max(10),
});

async function requireAdmin(context: { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string }) {
  const [{ data: member }, { data: isAdmin }] = await Promise.all([
    context.supabase.from("team_members").select("display_name,active").eq("user_id", context.userId).eq("active", true).maybeSingle(),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
  ]);
  if (!member?.active || !isAdmin) {
    throw new Error("Import TimeTree réservé à l’administration.");
  }
  return member.display_name || "Admin";
}

export type TimeTreeRowImportResult = {
  rowNumber: number;
  ok: boolean;
  bookingId: string | null;
  bookingCreated: boolean;
  patientAction: "created" | "updated" | "none";
  status: "confirmed" | "cancelled";
  practitioner: "Peggy" | "Lucie" | "Sophie" | "À vérifier";
  patientLabel: string;
  date: string;
  startTime: string;
  photosAttached: number;
  photoFallbackLinks: { url: string; reason: string }[];
  needsReview: boolean;
  reviewReasons: string[];
  error: string;
};

/** Admin-only: imports a batch of TimeTree CSV rows, fetches attachment URLs and updates dossiers. */
export const importTimeTreeBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ rows: z.array(importRowSchema).min(1).max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const actorName = await requireAdmin(context);
    const { fetchAndStoreTimeTreePhotoUrl, mergeTimeTreeDossier } = await import("./timetree-import.server");
    const results: TimeTreeRowImportResult[] = [];
    const dates = data.rows.map(r => r.startsAtIso).sort();
    const first = dates[0], last = dates[dates.length - 1];
    if (!first || !last) throw new Error("Aucune date à importer.");
    const { readAccountingRows } = await import("./accounting-review.server");
    const existing = await readAccountingRows(context.supabase, new Date(Date.parse(first) - 86400000).toISOString(), new Date(Date.parse(last) + 86400000).toISOString());
    const reviews = classifyAccountingRows([
      ...existing.map(b => ({ ...b, comments: `${b.access_notes ?? ""}` })),
      ...data.rows.map(r => ({ id: `row:${r.rowNumber}`, starts_at: r.startsAtIso, last_name: r.lastName, first_name: r.firstName, practitioner: r.practitioner, status: r.status, birth_date: r.birthDate, address: r.address, comments: r.comments })),
    ]);

    for (const row of data.rows) {
      const patientLabel = `${row.lastName} ${row.firstName}`.trim() || "Patient à compléter";
      try {
        const automatic = reviews[`row:${row.rowNumber}`];
        const validation = row.reviewManual ? row.validationStatus ?? "À vérifier" : automatic?.validation === "OK" ? row.validationStatus ?? "OK" : automatic?.validation ?? "À vérifier";
        const nonPatient = nonPatientReason(`${row.lastName} ${row.firstName}`, row.comments);
        if (nonPatient && !nonPatient.startsWith("Annulation") && !row.reviewManual) {
          results.push({ rowNumber: row.rowNumber, ok: true, bookingId: null, bookingCreated: false, patientAction: "none", status: row.status, practitioner: row.practitioner, patientLabel, date: row.date, startTime: row.startTime, photosAttached: 0, photoFallbackLinks: [], needsReview: true, reviewReasons: [nonPatient, "Ligne ignorée : aucun faux dossier patient créé"], error: "" });
          continue;
        }
        const rpc = await context.supabase.rpc("import_timetree_booking", {
          _practitioner: row.practitioner,
          _status: row.status,
          _location: row.location,
          _starts_at: row.startsAtIso,
          _ends_at: row.endsAtIso,
          _last_name: row.lastName,
          _first_name: row.firstName,
          ...(row.birthDate ? { _birth_date: row.birthDate } : {}),
          _address: row.address,
          _sector: row.sector,
          _comments: row.comments,
          _referral: row.referral,
          _amount_cents: row.amountCents,
          _performed: row.status !== "cancelled" && validation === "OK",
          _phone: row.phone,
          _email: row.email || null,
        });
        if (rpc.error || !rpc.data) {
          results.push({
            rowNumber: row.rowNumber,
            ok: false,
            bookingId: null,
            bookingCreated: false,
            patientAction: "none",
            status: row.status,
            practitioner: row.practitioner,
            patientLabel,
            date: row.date,
            startTime: row.startTime,
            photosAttached: 0,
            photoFallbackLinks: [],
            needsReview: true,
            reviewReasons: [...row.reviewReasons, rpc.error?.message || "Import impossible"],
            error: rpc.error?.message || "Import impossible",
          });
          continue;
        }
        const meta = rpc.data as unknown as {
          booking_id: string;
          booking_created: boolean;
          patient_action: "created" | "updated";
        };
        const bookingId = meta.booking_id;
        if (meta.booking_created) {
          const account = await context.supabase.from("booking_accounts").update({ validation_status: row.reviewManual ? validation : null, commission_percent: row.commissionPercent, care_location: row.location, updated_by: context.userId }).eq("booking_id", bookingId);
          if (account.error) throw new Error("Rendez-vous importé, contrôle comptable à reprendre.");
        }

        const downloadedPhotos: import("./anamnesis/model").Photo[] = [];
        const fallbackLinks: { url: string; reason: string }[] = [];
        for (const url of row.photoUrls) {
          const fetched = await fetchAndStoreTimeTreePhotoUrl(url, bookingId, row.takenAtLocal, context.supabase);
          if (fetched.ok) downloadedPhotos.push(fetched.photo);
          else fallbackLinks.push({ url: fetched.url, reason: fetched.reason });
        }

        const dossierRes = await mergeTimeTreeDossier(context.supabase, {
          bookingId,
          lastName: row.lastName,
          firstName: row.firstName,
          birthDate: row.birthDate,
          address: row.address,
          phone: row.phone,
          email: row.email,
          location: row.location,
          date: row.date,
          startsAtIso: row.startsAtIso,
          practitioner: row.practitioner,
          actorName,
          comments: row.comments,
          status: row.status,
          referral: row.referral,
          photos: downloadedPhotos,
          fallbackLinks: fallbackLinks.map((f) => f.url),
        });

        results.push({
          rowNumber: row.rowNumber,
          ok: true,
          bookingId,
          bookingCreated: Boolean(meta.booking_created),
          patientAction: meta.patient_action === "created" ? "created" : "updated",
          status: row.status,
          practitioner: row.practitioner,
          patientLabel,
          date: row.date,
          startTime: row.startTime,
          photosAttached: dossierRes.photosAdded,
          photoFallbackLinks: fallbackLinks,
          needsReview: validation !== "OK" || row.needsReview || fallbackLinks.length > 0,
          reviewReasons: [
            ...row.reviewReasons,
            ...(automatic?.reason ? [automatic.reason] : []),
            ...(fallbackLinks.length
              ? [`${fallbackLinks.length} lien(s) photo inaccessible(s) automatiquement (ajouté(s) dans le suivi)`]
              : []),
          ],
          error: "",
        });
      } catch (cause) {
        results.push({
          rowNumber: row.rowNumber,
          ok: false,
          bookingId: null,
          bookingCreated: false,
          patientAction: "none",
          status: row.status,
          practitioner: row.practitioner,
          patientLabel,
          date: row.date,
          startTime: row.startTime,
          photosAttached: 0,
          photoFallbackLinks: [],
          needsReview: true,
          reviewReasons: [...row.reviewReasons, cause instanceof Error ? cause.message : "Erreur d’import"],
          error: cause instanceof Error ? cause.message : "Erreur d’import",
        });
      }
    }
    return { results };
  });

/** Admin-only: attaches already-uploaded local TimeTree photos (in clinical-photos storage) to a booking dossier. */
export const attachTimeTreeLocalPhotos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        bookingId: z.string().uuid(),
        stage: z.enum(["avant", "apres"]).default("avant"),
        side: z.enum(["gauche", "droit", "libre"]).default("libre"),
        photos: z
          .array(
            z.object({
              id: z.string().min(1).max(120),
              storagePath: z.string().min(1).max(400),
              takenAt: z.string().max(40),
              title: z.string().max(120),
              slot: z.number().int().min(0).max(15).optional(),
            }),
          )
          .min(1)
          .max(40),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const actorName = await requireAdmin(context);
    const prefix = `${data.bookingId}/`;
    if (data.photos.some((p) => !p.storagePath.startsWith(prefix))) {
      throw new Error("Chemin de photo non autorisé.");
    }
    const bookingRes = await context.supabase
      .from("bookings")
      .select("id,last_name,first_name,birth_date,address,phone,email,location,starts_at,practitioner,status,referral")
      .eq("id", data.bookingId)
      .single();
    if (bookingRes.error || !bookingRes.data) throw new Error("Rendez-vous introuvable.");
    const b = bookingRes.data;
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(b.starts_at));
    const prac =
      b.practitioner === "Peggy" || b.practitioner === "Lucie" || b.practitioner === "Sophie"
        ? b.practitioner
        : "À vérifier";
    const { mergeTimeTreeDossier } = await import("./timetree-import.server");
    const res = await mergeTimeTreeDossier(context.supabase, {
      bookingId: b.id,
      lastName: b.last_name,
      firstName: b.first_name,
      birthDate: b.birth_date === "1900-01-01" ? null : b.birth_date,
      address: b.address ?? "",
      phone: b.phone ?? "",
      email: b.email ?? "",
      location: b.location === "domicile" ? "domicile" : "cabinet",
      date: day,
      startsAtIso: b.starts_at,
      practitioner: prac,
      actorName,
      comments: "",
      status: b.status === "cancelled" ? "cancelled" : "confirmed",
      referral: b.referral === "Doctoranytime" ? "Doctoranytime" : "Import TimeTree",
      photoStage: data.stage,
      photoSide: data.side,
      photos: data.photos.map((p) => ({
        id: p.id,
        data: "",
        storagePath: p.storagePath,
        takenAt: p.takenAt,
        recordedAt: new Date().toISOString(),
        title: p.title,
        source: "timetree" as const,
        ...(typeof p.slot === "number" ? { slot: p.slot } : {}),
      })),
      fallbackLinks: [],
    });
    return res;
  });

/** Admin-only: fetches existing bookings matching the dates found in dropped local photo filenames. */
export const lookupBookingsForPhotoDates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1).max(200),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const sorted = [...new Set(data.dates)].sort();
    const minDate = sorted[0]!;
    const maxDate = sorted[sorted.length - 1]!;
    const { data: rows, error } = await context.supabase
      .from("bookings")
      .select("id,starts_at,last_name,first_name,practitioner,status")
      .is("purged_at", null)
      .gte("starts_at", new Date(Date.parse(`${minDate}T00:00:00Z`) - 7200000).toISOString())
      .lt("starts_at", new Date(Date.parse(`${maxDate}T00:00:00Z`) + 93600000).toISOString())
      .limit(3000);
    if (error) throw new Error("Impossible de consulter les rendez-vous existants.");
    const dateSet = new Set(sorted);
    const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" });
    const timeFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit" });
    return (rows ?? [])
      .map((r) => {
        const d = new Date(r.starts_at);
        const date = dayFmt.format(d);
        const startTime = timeFmt.format(d).replace("h", ":");
        return {
          bookingId: r.id,
          date,
          startTime,
          lastName: r.last_name,
          firstName: r.first_name,
          practitioner: r.practitioner,
          status: r.status,
        };
      })
      .filter((r) => dateSet.has(r.date));
  });