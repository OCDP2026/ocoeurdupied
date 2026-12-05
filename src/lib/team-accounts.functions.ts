import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { inBrusselsPeriod, periodSchema } from "./team-period";
import { appointmentDuration } from "./booking-rules";
import {
  canMarkCarePerformed,
  inferCalendarPractitioner,
  type AccountingCalendarAppointment,
} from "./accounting-dashboard";
import { defaultAccount } from "./accounting";
import { availabilityEventId } from "./availability-calendar";
import { isCalendarUnavailability } from "./external-calendar-policy";
import { cleanExternalEventTitle, parseExternalEventDetails, savedFicheForEvent, splitExternalPatientName, type SavedFicheRef } from "./external-event-fiche";
import { sectorFromAddress } from "./home-sectors";
import { classifyAccountingRows, isAccountingExcludedMarker, isCalendarHolidayLabel } from "./accounting-review";

const paymentMethod = z.enum(["cash", "payconiq", "transfer", "invoice"]);

export const getMonthlyBookings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("is_team_member", { _user_id: context.userId });
    if (accessError || !allowed) throw new Error("Ce compte n’a pas accès aux rendez-vous.");
    const [year, month] = data.month.split("-").map(Number);
    if (!year || !month) throw new Error("Choisissez un mois.");
    const from = new Date(Date.UTC(year, month - 1, 1) - 7200000).toISOString();
    const until = new Date(Date.UTC(year, month, 1)).toISOString();
    const { data: bookings, error } = await context.supabase.from("bookings")
      .select("id,starts_at,ends_at,practitioner,location,first_name,last_name,address,status,phone")
      .gte("starts_at", from).lt("starts_at", until).order("starts_at");
    if (error) throw new Error("Les rendez-vous n’ont pas pu être chargés.");
    const fmt = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit" });
    return (bookings ?? []).filter(b => fmt.format(new Date(b.starts_at)) === data.month);
  });

/** Authenticated accounting read: admins may filter the team, practitioners only receive their own rows. */
export const getAccountingBookings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => periodSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("is_team_member", { _user_id: context.userId });
    if (accessError || !allowed) throw new Error("Votre accès à Ma compta est refusé.");
    const [{ data: admin }, { data: member }] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.from("team_members").select("display_name").eq("user_id", context.userId).eq("active", true).maybeSingle(),
    ]);
    const own = member?.display_name ?? "";
    if (!admin && !own) throw new Error("Votre profil de praticienne est introuvable.");
    const requested = data.practitioners.map(name => name.toLowerCase());
    const selected = admin
      ? requested
      : requested.length && requested.includes(own.toLowerCase()) ? [own.toLowerCase()] : [own.toLowerCase()];
    const { readAccountingRows } = await import("./accounting-review.server");
    const rows = await readAccountingRows(context.supabase, new Date(Date.parse(data.from) - 7200000).toISOString(), new Date(Date.parse(data.until) + 86400000).toISOString());
    const billableCandidates = (rows ?? []).filter(b => !isAccountingExcludedMarker(`${b.last_name} ${b.first_name}`, `${b.access_notes ?? ""}`));
    const review = classifyAccountingRows(billableCandidates.map(b => ({ ...b, comments: `${b.access_notes ?? ""}` })));
    const bookings = billableCandidates.filter(b =>
      inBrusselsPeriod(b.starts_at, data.from, data.until)
      && (selected.length === 0 || selected.includes(b.practitioner.toLowerCase())),
    ).map(b => ({ ...b, review_validation: review[b.id]?.validation ?? "À vérifier", review_reason: review[b.id]?.reason ?? "" }));
    const ids = bookings.map(b => b.id);
    const readAccounts = (batch: string[]) => context.supabase.from("booking_accounts").select("booking_id,amount_cents,charge_mode,commission_percent,rent_cents,performed,payment_method,parking_cents,collected_by_sophie,validation_status,care_location").in("booking_id", batch);
    const batches: string[][] = [];
    for (let offset = 0; offset < ids.length; offset += 250) batches.push(ids.slice(offset, offset + 250));
    const accountResults = await Promise.all(batches.map(batch => readAccounts(batch)));
    const accounts: NonNullable<Awaited<ReturnType<typeof readAccounts>>["data"]> = [];
    for (const result of accountResults) {
      if (result.error) throw new Error("Les montants de Ma compta n’ont pas pu être chargés.");
      accounts.push(...(result.data ?? []));
    }
    return { bookings, accounts };
  });

export const saveBookingAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    booking_id: z.string().uuid(),
    amount_cents: z.number().int().min(0).max(10000000),
    charge_mode: z.enum(["percentage", "fixed"]),
    commission_percent: z.number().min(0).max(100),
    rent_cents: z.number().int().min(0).max(10000000),
    performed: z.boolean(),
    collected_by_sophie: z.boolean().optional(),
    parking_cents: z.number().int().min(0).max(10000000).optional(),
    validation_status: z.enum(["OK", "À vérifier", "Doublon", "Exclu"]).nullable().optional(),
    care_location: z.enum(["cabinet", "domicile"]).nullable().optional(),
    payment_method: paymentMethod.optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { reviewCandidate: dayReview } = await import("./accounting-review.server");
    const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_booking", { _booking_id: data.booking_id });
    if (accessError || !allowed) throw new Error("Vous n’avez pas accès à ce rendez-vous.");
    const [bookingRead, storedRead] = await Promise.all([
      context.supabase.from('bookings').select('id,starts_at,status,last_name,first_name,practitioner,birth_date,address,access_notes').eq('id',data.booking_id).single(),
      context.supabase.from('booking_accounts').select('validation_status,collected_by_sophie').eq('booking_id',data.booking_id).maybeSingle(),
    ]);
    if (bookingRead.error || !bookingRead.data || storedRead.error) throw new Error("Le rendez-vous ne peut pas être contrôlé.");
    if (isAccountingExcludedMarker(`${bookingRead.data.last_name} ${bookingRead.data.first_name}`, `${bookingRead.data.access_notes ?? ""}`)) {
      throw new Error("Cette ligne (jour off, indisponibilité, réunion ou jour férié) est exclue de Ma compta.");
    }
    const override = data.validation_status === undefined ? storedRead.data?.validation_status : data.validation_status;
    const automatic = await dayReview(context.supabase, { ...bookingRead.data, comments: `${bookingRead.data.access_notes ?? ""}` });
    const effectiveStatus = override ?? automatic?.validation ?? "À vérifier";
    const performed = data.performed && effectiveStatus === "OK";
    if(performed){
      const booking=bookingRead;
      if(booking.error||!booking.data||booking.data.status==='cancelled'||!canMarkCarePerformed(booking.data.starts_at,Date.now()))throw new Error('Le soin pourra être marqué réalisé à partir du jour du rendez-vous.');
    }
    const isSophie = bookingRead.data.practitioner.trim().toLowerCase() === "sophie";
    const collectedBySophie = isSophie
      ? false
      : data.collected_by_sophie !== undefined
        ? data.collected_by_sophie
        : Boolean(storedRead.data?.collected_by_sophie);
    const { payment_method, validation_status, care_location, collected_by_sophie: _ignored, parking_cents, ...values } = data;
    const { error } = await context.supabase.from("booking_accounts").upsert({
      ...values,
      performed,
      collected_by_sophie: collectedBySophie,
      ...(parking_cents !== undefined ? { parking_cents } : {}),
      ...(validation_status !== undefined ? { validation_status } : {}),
      ...(care_location !== undefined ? { care_location } : {}),
      ...(payment_method ? { payment_method } : {}),
      updated_by: context.userId,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("Les montants n’ont pas pu être enregistrés.");
    return { ok: true, performed, validation_status: effectiveStatus, collected_by_sophie: collectedBySophie, starts_at: bookingRead.data.starts_at };
  });

const completedCareSchema = z.object({
  practitioner: z.enum(["Peggy", "Lucie", "Sophie"]),
  location: z.enum(["cabinet", "domicile"]),
  starts: z.string().refine(value => Number.isFinite(Date.parse(value)), "Date et heure invalides."),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  address: z.string().trim().max(400),
  phone: z.string().trim().max(50),
  email: z.union([z.string().email(), z.literal("")]),
  amount_cents: z.number().int().min(0).max(10000000),
  payment_method: paymentMethod,
  identity: z.record(z.string(), z.unknown()).optional(),
});

/** Authenticated forgotten-care entry: local agenda and accounting, own practitioner unless admin. */
export const createCompletedCareAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => completedCareSchema.parse(d))
  .handler(async ({ data, context }) => {
    const start = Date.parse(data.starts);
    if (data.location === "domicile" && data.address.trim().length < 6) {
      throw new Error("Renseignez l’adresse complète du soin à domicile.");
    }
    const address = data.location === "cabinet" ? "Eeuwfeestlaan 6, 1860 Meise" : data.address.trim();
    const ends = new Date(start + appointmentDuration(data.location) * 60000).toISOString();
    const sector = data.location === "domicile" ? sectorFromAddress(address)?.slug ?? "" : "";
    const result = await context.supabase.rpc("create_completed_care", {
      _practitioner: data.practitioner,
      _location: data.location,
      _starts_at: new Date(start).toISOString(),
      _ends_at: ends,
      _first_name: data.firstName,
      _last_name: data.lastName,
      _birth_date: data.birthDate,
      _address: address,
      _phone: data.phone,
      _email: data.email,
      _sector: sector,
      _amount_cents: data.amount_cents,
      _payment_method: data.payment_method,
    });
    if (result.error || !result.data) {
      const message = result.error?.message ?? "";
      if (/existe déjà/i.test(message)) throw new Error("Ce soin existe déjà dans l’agenda.");
      if (/propres soins|Accès équipe/i.test(message)) throw new Error("Vous pouvez ajouter uniquement vos propres soins.");
      if (/fauteuil|Capacité du cabinet/i.test(message)) throw new Error("Le fauteuil du cabinet était déjà occupé à cette heure.");
      throw new Error("Le soin oublié n’a pas pu être ajouté. Vérifiez les informations puis réessayez.");
    }
    let identitySaved = true;
    if (data.identity) {
      const clinical = await context.supabase.rpc('read_clinical_dossier', { _booking_id: result.data });
      const record = (clinical.data as unknown as { record?: { dossier: Record<string, unknown>; version: number } } | null)?.record;
      if (record) {
        const identity: Record<string, unknown> = {};
        for (const key of ['nom','prenom','naissance','tel','email','adresse','cp','commune','adresseInfo','mutuelle','referral','referralOther','responsable']) {
          if (data.identity[key] !== undefined) identity[key] = data.identity[key];
        }
        const written = await context.supabase.rpc('write_clinical_dossier', { _booking_id: result.data, _version: record.version, _dossier: JSON.parse(JSON.stringify({ ...record.dossier, ...identity })) });
        identitySaved = !written.error;
      } else identitySaved = false;
    }
    return { ok: true, bookingId: result.data, identitySaved };
  });

/** Reads Google Agenda appointments for the selected accounting period (not yet stored in bookings). */
export const getAccountingCalendarAppointments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => periodSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("is_team_member", { _user_id: context.userId });
    if (accessError || !allowed) throw new Error("Votre accès à Ma compta est refusé.");
    const [{ data: admin }, { data: member }] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.from("team_members").select("display_name").eq("user_id", context.userId).eq("active", true).maybeSingle(),
    ]);
    const own = member?.display_name ?? "";
    if (!admin && !own) throw new Error("Votre profil de praticienne est introuvable.");
    const requested = data.practitioners.map(name => name.toLowerCase());
    const selected = admin
      ? requested
      : [own.toLowerCase()];

    const startMs = Date.parse(`${data.from}T00:00:00Z`);
    const endMs = Date.parse(`${data.until}T00:00:00Z`) + 86400000;
    if (endMs - startMs > 95 * 86400000) {
      return { events: [] as AccountingCalendarAppointment[], error: "Sélectionnez une période de 3 mois maximum pour afficher les rendez-vous Google Agenda." };
    }

    const { listTeamEvents } = await import("./google-calendar.server");
    const { readAccountingRows } = await import("./accounting-review.server");
    const sliceMs = 31 * 86400000;
    const slices: { min: string; max: string }[] = [];
    for (let cursor = startMs; cursor < endMs; cursor += sliceMs) {
      slices.push({
        min: new Date(cursor - 7200000).toISOString(),
        max: new Date(Math.min(endMs, cursor + sliceMs) + 7200000).toISOString(),
      });
    }
    const [sliceResults, existingRows, { data: windows }, { data: fiches }] = await Promise.all([
      Promise.all(slices.map(slice =>
        listTeamEvents(slice.min, slice.max).catch(() => ({
          events: [] as Awaited<ReturnType<typeof listTeamEvents>>["events"],
          error: "Les rendez-vous Google Agenda ne peuvent pas être lus pour le moment.",
        })),
      )),
      readAccountingRows(context.supabase, new Date(startMs - 86400000).toISOString(), new Date(endMs + 86400000).toISOString()),
      context.supabase.from("availability_windows").select("id").eq("active", true).eq("kind", "indisponible"),
      context.supabase.from("team_patients").select("id,last_name,first_name,practitioner,record").limit(2000),
    ]);
    const rawEvents: Awaited<ReturnType<typeof listTeamEvents>>["events"] = [];
    let calendarError = "";
    for (const chunk of sliceResults) {
      rawEvents.push(...chunk.events);
      if (chunk.error && !calendarError) calendarError = chunk.error;
    }

    const localIds = new Set((windows ?? []).map(w => availabilityEventId(w.id)));
    const linkedBookings = existingRows;
    const savedFiches = (fiches ?? []) as unknown as SavedFicheRef[];
    const seen = new Set<string>();
    const events: AccountingCalendarAppointment[] = [];

    for (const e of rawEvents) {
      if (e.holiday) continue;
      const colorId = "colorId" in e ? e.colorId : undefined;
      if (e.status === "cancelled" || colorId === "8") continue;
      if (!e.start.dateTime) continue;
      if (isCalendarUnavailability(e.summary ?? "")) continue;
      if (isCalendarHolidayLabel(e.summary ?? "")) continue;
      if (isAccountingExcludedMarker(e.summary ?? "", e.description ?? "")) continue;
      const uid = (e.iCalUID ?? "").split("@")[0] ?? "";
      if (localIds.has(e.id.split("_")[0] ?? "") || localIds.has(uid)) continue;

      const practitioner = inferCalendarPractitioner({ practitioner: e.practitioner, colorId });
      if (!practitioner) continue;
      if (selected.length > 0 && !selected.includes(practitioner.toLowerCase())) continue;
      if (!inBrusselsPeriod(e.start.dateTime, data.from, data.until)) continue;

      const startParsed = Date.parse(e.start.dateTime);
      if (!Number.isFinite(startParsed)) continue;
      const alreadyLinked = linkedBookings.some(b => {
        const idMatch = [b.calendar_event_id, b.id.replaceAll("-", "")].some(
          id => id && [e.id, uid, e.id.replace(/ocdp$/, ""), uid.replace(/ocdp$/, "")].includes(id),
        );
        return idMatch;
      });
      if (alreadyLinked) continue;

      const title = cleanExternalEventTitle(e.summary ?? "");
      const dedupKey = `${practitioner.toLowerCase()}|${e.id}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      const parsed = parseExternalEventDetails({
        title: e.summary ?? "",
        description: e.description ?? "",
        location: e.location ?? "",
      });
      const fiche = savedFicheForEvent({ start: e.start.dateTime, title: e.summary ?? "", practitioner }, savedFiches, Boolean(admin));
      const split = splitExternalPatientName(parsed.displayName);
      const rec = fiche?.record ?? null;
      const ficheAddress = rec ? [rec.adresse, [rec.cp, rec.commune].filter(Boolean).join(" ")].filter(Boolean).join(", ") : "";
      const endParsed = e.end.dateTime ? Date.parse(e.end.dateTime) : NaN;
      const endsAt = Number.isFinite(endParsed) && endParsed > startParsed
        ? new Date(endParsed).toISOString()
        : new Date(startParsed + appointmentDuration(parsed.location) * 60000).toISOString();

      events.push({
        calendarEventId: e.id,
        practitioner,
        starts_at: new Date(startParsed).toISOString(),
        ends_at: endsAt,
        last_name: fiche?.last_name?.trim() || split.lastName,
        first_name: fiche?.first_name?.trim() || split.firstName,
        birth_date: rec?.naissance && /^\d{4}-\d{2}-\d{2}$/.test(rec.naissance) ? rec.naissance : null,
        location: parsed.location,
        address: parsed.location === "domicile" ? (parsed.address || ficheAddress || "") : "Eeuwfeestlaan 6, 1860 Meise",
        phone: rec?.tel?.trim() || parsed.phone || "",
        email: rec?.email?.trim() || parsed.email || "",
        title,
        amount_cents: defaultAccount(parsed.location, e.start.dateTime).amount_cents,
        comments: `${e.summary ?? ""}\n${e.description ?? ""}`,
      });
    }

    events.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    const billableExisting = existingRows.filter(b => !isAccountingExcludedMarker(`${b.last_name} ${b.first_name}`, `${b.access_notes ?? ""}`));
    const reviews = classifyAccountingRows([...billableExisting.map(b => ({ ...b, comments: `${b.access_notes ?? ""}` })), ...events.map(e => ({ ...e, id: `google:${e.calendarEventId}` }))]);
    const existingIds = new Set(billableExisting.map(b => b.id));
    return {
      events: events.map(e => {
        const r = reviews[`google:${e.calendarEventId}`];
        const dupBookingId = r?.duplicateOf && existingIds.has(r.duplicateOf) ? r.duplicateOf : undefined;
        return {
          ...e,
          validation_status: r?.validation ?? "À vérifier",
          review_reason: r?.reason ?? "",
          ...(dupBookingId ? { duplicateOfBookingId: dupBookingId } : {}),
        };
      }),
      error: calendarError,
    };
  });

const importCalendarCareSchema = z.object({
  calendar_event_id: z.string().trim().min(1).max(1024),
  practitioner: z.enum(["Peggy", "Lucie", "Sophie"]),
  location: z.enum(["cabinet", "domicile"]),
  starts_at: z.string().refine(v => Number.isFinite(Date.parse(v)), "Date invalide."),
  ends_at: z.string().refine(v => Number.isFinite(Date.parse(v)), "Date de fin invalide."),
  first_name: z.string().trim().max(100),
  last_name: z.string().trim().max(100),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  address: z.string().trim().max(400),
  phone: z.string().trim().max(50),
  email: z.string().trim().max(160),
  amount_cents: z.number().int().min(0).max(10000000),
  performed: z.boolean(),
  title: z.string().max(4000).optional(),
  comments: z.string().max(8000).optional(),
  validation_status: z.enum(["OK", "À vérifier", "Doublon", "Exclu"]).nullable().optional(),
  payment_method: paymentMethod.optional(),
});

/** Imports a Google Agenda appointment into local bookings & booking_accounts without writing back to Google. */
export const importCalendarCareAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => importCalendarCareSchema.parse(d))
  .handler(async ({ data, context }) => {
    if (isAccountingExcludedMarker(data.title || `${data.last_name} ${data.first_name}`, data.comments ?? "")) {
      throw new Error("Cette ligne (jour off, indisponibilité, réunion ou jour férié) est exclue de Ma compta.");
    }
    const { reviewCandidate: dayReview } = await import("./accounting-review.server");
    const review = await dayReview(context.supabase, { ...data, id: `google:${data.calendar_event_id}` });
    const validation = data.validation_status ?? review?.validation ?? "À vérifier";
    const performed = data.performed && validation === "OK";
    if (performed && !canMarkCarePerformed(data.starts_at, Date.now())) {
      throw new Error("Le soin pourra être marqué réalisé à partir du jour du rendez-vous.");
    }
    const sector = data.location === "domicile" && data.address ? sectorFromAddress(data.address)?.slug ?? "" : "";
    const result = await context.supabase.rpc("import_calendar_care", {
      _practitioner: data.practitioner,
      _calendar_event_id: data.calendar_event_id,
      _location: data.location,
      _starts_at: new Date(Date.parse(data.starts_at)).toISOString(),
      _ends_at: new Date(Date.parse(data.ends_at)).toISOString(),
      _first_name: data.first_name || "À compléter",
      _last_name: data.last_name || "Patient",
      _birth_date: data.birth_date ?? "1900-01-01",
      _address: data.address,
      _phone: data.phone,
      _email: data.email,
      _sector: sector,
      _amount_cents: data.amount_cents,
      _performed: performed,
      ...(data.payment_method ? { _payment_method: data.payment_method } : {}),
    });
    if (result.error || !result.data) {
      throw new Error(result.error?.message || "Ce rendez-vous Google Agenda n’a pas pu être importé.");
    }
    const stored = await context.supabase.from("booking_accounts").update({ validation_status: data.validation_status ?? (validation === "OK" ? null : validation), care_location: data.location, updated_by: context.userId }).eq("booking_id", result.data);
    if (stored.error) throw new Error("Rendez-vous importé, mais validation à vérifier avant de le compter.");
    return { ok: true, bookingId: result.data };
  });
