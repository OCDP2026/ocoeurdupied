import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

export const getAnamnesis = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: permission } = await context.supabase.rpc("can_access_booking", { _booking_id: data.bookingId });
    if (permission || !allowed) throw new Error("Vous n’avez pas accès à cette fiche.");
    const { data: booking, error } = await context.supabase.from("bookings").select("id,first_name,last_name,birth_date,address,phone,email,starts_at,practitioner,location,care").eq("id", data.bookingId).single();
    if (error || !booking) throw new Error("Rendez-vous introuvable.");
    const { data: record, error: recordError } = await context.supabase.from("booking_anamneses").select("dossier,version").eq("booking_id", data.bookingId).maybeSingle();
    if (recordError) throw new Error("La fiche n’a pas pu être chargée.");
    return { booking, record };
  });
export const saveAnamnesis = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid(), version: z.number().int().min(0), dossier: z.object({ id: z.string(), nom: z.string(), prenom: z.string(), visits: z.array(z.object({ id: z.string(), date: z.string() }).passthrough()) }).passthrough() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: permission } = await context.supabase.rpc("can_access_booking", { _booking_id: data.bookingId });
    if (permission || !allowed) throw new Error("Vous n’avez pas accès à cette fiche.");
    const serialized = JSON.stringify(data.dossier);
    if (serialized.length > 12000000) throw new Error("Cette fiche contient trop de photos. Réduisez leur nombre avant d’enregistrer.");
    const values = { dossier: JSON.parse(serialized) as Json, version: data.version + 1, updated_by: context.userId, updated_at: new Date().toISOString() };
    const result = data.version === 0
      ? await context.supabase.from("booking_anamneses").insert({ booking_id: data.bookingId, ...values }).select("version").single()
      : await context.supabase.from("booking_anamneses").update(values).eq("booking_id", data.bookingId).eq("version", data.version).select("version").maybeSingle();
    if (result.error || !result.data) throw new Error("Enregistrement impossible : la fiche a peut-être changé. Gardez vos notes et rechargez la fiche.");
    return { version: result.data.version };
  });