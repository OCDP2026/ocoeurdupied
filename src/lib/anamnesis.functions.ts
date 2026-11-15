import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import type { Patient } from './anamnesis/model';

export const getAnamnesis = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc('read_clinical_dossier', { _booking_id: data.bookingId });
    if (error || !result) throw new Error('Vous n’avez pas accès à cette fiche.');
    const clinical = result as unknown as { record: { dossier: Patient; version: number } | null };
    if (clinical.record) {
      const { archiveClinicalDossier } = await import('./clinical-drive.server');
      await archiveClinicalDossier(data.bookingId, clinical.record.version, clinical.record.dossier);
    }
    return result as unknown as { booking: { id: string; first_name: string; last_name: string; birth_date: string; address: string; phone: string; email: string | null; starts_at: string; practitioner: string; location: string; care: string }; record: { dossier: Patient; version: number } | null };
  });
export const saveAnamnesis = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid(), version: z.number().int().min(0), dossier: z.object({ id: z.string(), nom: z.string(), prenom: z.string(), visits: z.array(z.object({ id: z.string(), date: z.string() }).passthrough()) }).passthrough() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: permission } = await context.supabase.rpc("can_access_clinical", { _booking_id: data.bookingId });
    if (permission || !allowed) throw new Error("Vous n’avez pas accès à cette fiche.");
    const serialized = JSON.stringify(data.dossier);
    if (serialized.length > 12000000) throw new Error("Cette fiche contient trop de photos. Réduisez leur nombre avant d’enregistrer.");
    if (serialized.includes('data:image/') || serialized.includes('/object/sign/')) throw new Error('Les photos doivent être enregistrées dans le stockage privé.');
    const result = await context.supabase.rpc('write_clinical_dossier', { _booking_id: data.bookingId, _version: data.version, _dossier: JSON.parse(serialized) as Json });
    if (result.error || !result.data) throw new Error("Enregistrement impossible : la fiche a peut-être changé. Gardez vos notes et rechargez la fiche.");
    const { archiveClinicalDossier } = await import('./clinical-drive.server');
    const driveArchived = await archiveClinicalDossier(data.bookingId, result.data, JSON.parse(serialized));
    return { version: result.data, driveArchived };
  });