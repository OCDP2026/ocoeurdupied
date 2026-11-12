import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getMonthlyBookings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("is_team_member", { _user_id: context.userId });
    if (accessError || !allowed) throw new Error("Ce compte n’a pas accès aux rendez-vous.");
    const [year, month] = data.month.split("-").map(Number);
    if (!year || !month) throw new Error("Choisissez un mois.");
    // Brussels is always UTC+1 or UTC+2: cover boundaries, filter exact local month below.
    const from = new Date(Date.UTC(year, month - 1, 1) - 7200000).toISOString();
    const until = new Date(Date.UTC(year, month, 1)).toISOString();
    const { data: bookings, error } = await context.supabase.from("bookings")
      .select("id,starts_at,ends_at,practitioner,location,care,first_name,last_name,address,status,birth_date")
      .gte("starts_at", from).lt("starts_at", until).order("starts_at");
    if (error) throw new Error("Les rendez-vous n’ont pas pu être chargés.");
    const fmt = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit" });
    return (bookings ?? []).filter(b => fmt.format(new Date(b.starts_at)) === data.month);
  });

export const saveBookingAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ booking_id: z.string().uuid(), amount_cents: z.number().int().min(0).max(10000000), charge_mode: z.enum(["percentage", "fixed"]), commission_percent: z.number().min(0).max(100), rent_cents: z.number().int().min(0).max(10000000), performed: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_booking", { _booking_id: data.booking_id });
    if (accessError || !allowed) throw new Error("Vous n’avez pas accès à ce rendez-vous.");
    const { error } = await context.supabase.from("booking_accounts").upsert({ ...data, updated_by: context.userId, updated_at: new Date().toISOString() });
    if (error) throw new Error("Les montants n’ont pas pu être enregistrés.");
    return { ok: true };
  });