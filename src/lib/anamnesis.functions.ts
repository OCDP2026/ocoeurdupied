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
    const {resumeLegacyClinical}=await import('./legacy-clinical.server');
    const clinical = await resumeLegacyClinical(data.bookingId,context.supabase,result as unknown as { record: { dossier: Patient; version: number } | null });
    if (clinical.record) {
      const { archiveClinicalDossier } = await import('./clinical-drive.server');
      await archiveClinicalDossier(data.bookingId, clinical.record.version, clinical.record.dossier, context.supabase);
    }
    return {...(result as object),record:clinical.record} as unknown as { booking: { id: string; first_name: string; last_name: string; birth_date: string; address: string; phone: string; email: string | null; starts_at: string; practitioner: string; location: string; care: string }; record: { dossier: Patient; version: number } | null };
  });
export const saveAnamnesis = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid(), version: z.number().int().min(0), dossier: z.object({ id: z.string(), nom: z.string(), prenom: z.string(), visits: z.array(z.object({ id: z.string(), date: z.string() }).passthrough()) }).passthrough() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: permission } = await context.supabase.rpc("can_access_clinical", { _booking_id: data.bookingId });
    if (permission || !allowed) throw new Error("Vous n’avez pas accès à cette fiche.");
    const serialized = JSON.stringify({...data.dossier,updatedAt:new Date().toISOString()});
    if (serialized.length > 12000000) throw new Error("Cette fiche contient trop de photos. Réduisez leur nombre avant d’enregistrer.");
    if (serialized.includes('data:image/') || serialized.includes('/object/sign/')) throw new Error('Les photos doivent être enregistrées dans le stockage privé.');
    const result = await context.supabase.rpc('write_clinical_dossier', { _booking_id: data.bookingId, _version: data.version, _dossier: JSON.parse(serialized) as Json });
    if (result.error || !result.data) throw new Error("Enregistrement impossible : la fiche a peut-être changé. Gardez vos notes et rechargez la fiche.");
    const { archiveClinicalDossier } = await import('./clinical-drive.server');
    const driveArchived = await archiveClinicalDossier(data.bookingId, result.data, JSON.parse(serialized), context.supabase);
    return { version: result.data, driveArchived };
  });
export const getClinicalRevisions=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({bookingId:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
 const result=await context.supabase.rpc('read_clinical_revisions',{_booking_id:data.bookingId});if(result.error)throw new Error('Historique inaccessible.');return result.data as unknown as {version:number;recorded_at:string;actor_name:string;dossier:Patient}[];
});
export const exportClinicalPdf=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({bookingId:z.string().uuid(),email:z.boolean().default(false)}).parse(d)).handler(async({data,context})=>{
 const result=await context.supabase.rpc('read_clinical_dossier',{_booking_id:data.bookingId});if(result.error||!result.data)throw new Error('Accès clinique refusé.');
 const record=(result.data as unknown as {record:{dossier:Patient;version:number}}).record;if(!record)throw new Error('Enregistrez la fiche avant de l’exporter.');
 const {clinicalPdfWithPhotos}=await import('./clinical-pdf.server');const bytes=await clinicalPdfWithPhotos(record.dossier,record.dossier.updatedAt||record.dossier.createdAt,context.supabase);
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const path=`${data.bookingId}/exports/anamnese-v${record.version}.pdf`;
 const upload=await supabaseAdmin.storage.from('clinical-photos').upload(path,bytes,{contentType:'application/pdf',upsert:true});if(upload.error)throw new Error('Export interrompu.');
 const link=await supabaseAdmin.storage.from('clinical-photos').createSignedUrl(path,86400);if(link.error||!link.data)throw new Error('Lien indisponible.');
 if(data.email){const recipient=z.string().email().safeParse(record.dossier.email);if(!recipient.success)throw new Error('E-mail patient manquant.');const {sendTemplateEmail}=await import('./email-templates/send-email');const sent=await sendTemplateEmail('patient-document',recipient.data,{templateData:{number:'Anamnèse',url:link.data.signedUrl,clinical:true},idempotencyKey:`clinical-${data.bookingId}-${record.version}-${crypto.randomUUID()}`});if(!sent.sent)throw new Error('Adresse bloquée pour les e-mails.');}
 return {url:link.data.signedUrl};
});
