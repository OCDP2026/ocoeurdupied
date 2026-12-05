import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import type { Patient } from './anamnesis/model';
import type { LegacyFolderOption } from './legacy-clinical';
import { clinicalContactPatch } from './clinical-contact-sync';

export const getAnamnesis = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid(), chosenFolderId: z.string().regex(/^[A-Za-z0-9_-]{10,200}$/).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc('read_clinical_dossier', { _booking_id: data.bookingId });
    if (error || !result) throw new Error('Vous n’avez pas accès à cette fiche.');
    const rawResult = result as unknown as { record: { dossier: Patient; version: number } | null };
    const {resumeLegacyClinical}=await import('./legacy-clinical.server');
    let clinical: { record: { dossier: Patient; version: number } | null; legacyFolders?: LegacyFolderOption[] } = rawResult;
    if (data.chosenFolderId) {
      clinical = await resumeLegacyClinical(data.bookingId, context.supabase, rawResult, data.chosenFolderId);
    } else {
      try {
        clinical = await resumeLegacyClinical(data.bookingId, context.supabase, rawResult);
      } catch (e) {
        console.warn('Reprise automatique du dossier Drive ignorée à l’ouverture', e instanceof Error ? e.message : e);
        clinical = rawResult;
      }
    }
    if (clinical.record) {
      try {
        const { archiveClinicalDossier } = await import('./clinical-drive.server');
        await archiveClinicalDossier(data.bookingId, clinical.record.version, clinical.record.dossier, context.supabase);
      } catch (e) {
        console.warn('Archivage Google Drive ignoré à l’ouverture', e instanceof Error ? e.message : e);
      }
    }
    return {...(result as object),record:clinical.record,legacyFolders:clinical.legacyFolders ?? []} as unknown as { booking: { id: string; first_name: string; last_name: string; birth_date: string; address: string; phone: string; email: string | null; starts_at: string; practitioner: string; location: string; care: string }; record: { dossier: Patient; version: number } | null; legacyFolders: LegacyFolderOption[] };
  });
export const saveAnamnesis = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid(), version: z.number().int().min(0), dossier: z.object({ id: z.string(), nom: z.string(), prenom: z.string(), visits: z.array(z.object({ id: z.string(), date: z.string() }).passthrough()) }).passthrough() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: permission } = await context.supabase.rpc("can_access_clinical", { _booking_id: data.bookingId });
    if (permission || !allowed) throw new Error("Vous n’avez pas accès à cette fiche.");
    const serialized = JSON.stringify({...data.dossier,updatedAt:new Date().toISOString()});
    if (serialized.length > 12000000) throw new Error("Cette fiche contient trop de photos. Réduisez leur nombre avant d’enregistrer.");
    if (serialized.includes('data:image/') || serialized.includes('/object/sign/')) throw new Error('Les photos doivent être enregistrées dans le stockage privé.');
    const savedDossier = JSON.parse(serialized) as Patient;
    const result = await context.supabase.rpc('write_clinical_dossier', { _booking_id: data.bookingId, _version: data.version, _dossier: savedDossier as unknown as Json });
    if (result.error || !result.data) throw new Error("Enregistrement impossible : la fiche a peut-être changé. Gardez vos notes et rechargez la fiche.");
    let contactsSynced = false;
    const booking = await context.supabase.from('bookings').select('location').eq('id', data.bookingId).maybeSingle();
    if (!booking.error && booking.data) {
      const patch = clinicalContactPatch(savedDossier, booking.data.location);
      if (!Object.keys(patch).length) contactsSynced = true;
      else {
        const synced = await context.supabase.from('bookings').update(patch).eq('id', data.bookingId);
        contactsSynced = !synced.error;
      }
    }
    const { archiveClinicalDossier } = await import('./clinical-drive.server');
    let driveArchived = false;
    try {
      driveArchived = await archiveClinicalDossier(data.bookingId, result.data, savedDossier, context.supabase);
    } catch (e) {
      console.warn('Archivage Google Drive ignoré à la sauvegarde', e instanceof Error ? e.message : e);
    }
    return { version: result.data, driveArchived, contactsSynced };
  });
export const getClinicalRevisions=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({bookingId:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
 const result=await context.supabase.rpc('read_clinical_revisions',{_booking_id:data.bookingId});if(result.error)throw new Error('Historique inaccessible.');return result.data as unknown as {version:number;recorded_at:string;actor_name:string;dossier:Patient}[];
});
export const exportClinicalPdf=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({bookingId:z.string().uuid(),email:z.boolean().default(false),visitId:z.string().max(120).optional()}).parse(d)).handler(async({data,context})=>{
 const result=await context.supabase.rpc('read_clinical_dossier',{_booking_id:data.bookingId});if(result.error||!result.data)throw new Error('Accès clinique refusé.');
 const record=(result.data as unknown as {record:{dossier:Patient;version:number}}).record;if(!record)throw new Error('Enregistrez la fiche avant de l’exporter.');
 const {patientDossierHistory}=await import('./patient-dossier-history.server');
 const dossier=data.visitId?{...record.dossier,visits:record.dossier.visits.filter(v=>v.id===data.visitId)}:await patientDossierHistory(record.dossier,context.supabase,data.bookingId);if(data.visitId&&!dossier.visits.length)throw new Error('Bilan introuvable.');
 const p=record.dossier;const acc=await context.supabase.from('bookings').select('id,starts_at,booking_accounts(amount_cents,parking_cents,payment_method,performed),patient_documents(kind,number)').ilike('last_name',p.nom).ilike('first_name',p.prenom).eq('birth_date',p.naissance).order('starts_at');
 type AccRow={starts_at:string;booking_accounts:{amount_cents:number;parking_cents:number|null;payment_method:string|null;performed:boolean}[]|{amount_cents:number;parking_cents:number|null;payment_method:string|null;performed:boolean}|null;patient_documents:{kind:string;number:string}[]|null};
 const billing=data.visitId?[]:((acc.data??[]) as unknown as AccRow[]).flatMap(r=>{const a=Array.isArray(r.booking_accounts)?r.booking_accounts[0]:r.booking_accounts;if(!a)return [];return [{date:r.starts_at,amountCents:a.amount_cents+(a.parking_cents??0),method:a.payment_method??'',performed:a.performed,documents:(r.patient_documents??[]).map(d=>`${d.kind==='invoice'?'Facture':'Reçu'} ${d.number}`)}];});
 const {clinicalPdfWithPhotos}=await import('./clinical-pdf.server');const bytes=await clinicalPdfWithPhotos(dossier,record.dossier.updatedAt||record.dossier.createdAt,context.supabase,billing);
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const path=`${data.bookingId}/exports/${data.visitId?`bilan-${data.visitId.replace(/[^a-zA-Z0-9-]/g,'')}-`:'anamnese-'}v${record.version}.pdf`;
 const upload=await supabaseAdmin.storage.from('clinical-photos').upload(path,bytes,{contentType:'application/pdf',upsert:true});if(upload.error)throw new Error('Export interrompu.');
 const link=await supabaseAdmin.storage.from('clinical-photos').createSignedUrl(path,86400);if(link.error||!link.data)throw new Error('Lien indisponible.');
 if(data.email){const recipient=z.string().email().safeParse(record.dossier.email);if(!recipient.success)throw new Error('E-mail patient manquant.');const {sendTemplateEmail}=await import('./email-templates/send-email');const sent=await sendTemplateEmail('patient-document',recipient.data,{templateData:{number:'Anamnèse',url:link.data.signedUrl,clinical:true},idempotencyKey:`clinical-${data.bookingId}-${record.version}-${crypto.randomUUID()}`});if(!sent.sent)throw new Error('Adresse bloquée pour les e-mails.');}
 return {url:link.data.signedUrl};
});
