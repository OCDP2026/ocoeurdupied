import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { inBrusselsPeriod, periodSchema } from "./team-period";
import { appointmentDuration } from "./booking-rules";
import { canMarkCarePerformed } from "./accounting-dashboard";
import { sectorFromAddress } from "./home-sectors";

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
    const { data: rows, error } = await context.supabase.from("bookings")
      .select("id,starts_at,ends_at,practitioner,location,first_name,last_name,birth_date,address,status,phone,email,access_notes")
      .is("purged_at", null)
      .gte("starts_at", new Date(Date.parse(data.from) - 7200000).toISOString())
      .lt("starts_at", new Date(Date.parse(data.until) + 86400000).toISOString())
      .order("starts_at", { ascending: true });
    if (error) throw new Error("Les rendez-vous de Ma compta n’ont pas pu être chargés.");
    const bookings = (rows ?? []).filter(b =>
      inBrusselsPeriod(b.starts_at, data.from, data.until)
      && (selected.length === 0 || selected.includes(b.practitioner.toLowerCase())),
    );
    const ids = bookings.map(b => b.id);
    const accounts = ids.length
      ? await context.supabase.from("booking_accounts").select("booking_id,amount_cents,charge_mode,commission_percent,rent_cents,performed,payment_method,parking_cents").in("booking_id", ids)
      : { data: [], error: null };
    if (accounts.error) throw new Error("Les montants de Ma compta n’ont pas pu être chargés.");
    return { bookings, accounts: accounts.data ?? [] };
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
    payment_method: paymentMethod.optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_booking", { _booking_id: data.booking_id });
    if (accessError || !allowed) throw new Error("Vous n’avez pas accès à ce rendez-vous.");
    if(data.performed){
      const booking=await context.supabase.from('bookings').select('starts_at,status').eq('id',data.booking_id).single();
      if(booking.error||!booking.data||booking.data.status==='cancelled'||!canMarkCarePerformed(booking.data.starts_at,Date.now()))throw new Error('Le soin pourra être marqué réalisé à partir de l’heure du rendez-vous.');
    }
    const { payment_method, ...values } = data;
    const { error } = await context.supabase.from("booking_accounts").upsert({ ...values, ...(payment_method ? { payment_method } : {}), updated_by: context.userId, updated_at: new Date().toISOString() });
    if (error) throw new Error("Les montants n’ont pas pu être enregistrés.");
    return { ok: true };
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
