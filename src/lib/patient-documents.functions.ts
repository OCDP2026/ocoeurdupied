import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { documentSchema,type PatientDocument } from './patient-document';
import type { Json } from '@/integrations/supabase/types';
export const createPatientDocument=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>documentSchema.parse(d)).handler(async({data,context})=>{
  const {data:prepared,error}=await context.supabase.rpc('prepare_patient_document',{_booking_id:data.bookingId,_kind:data.kind,_amount:data.amount,_parking:data.parking,_method:data.method,_issuer:{...data.issuer,bce:data.issuer.bce.replace(/[.\s]/g,'')} as Json});
  if(error||!prepared)throw new Error('Document refusé. Vérifiez vos accès, le rendez-vous et les coordonnées légales.');
  const doc=prepared as unknown as PatientDocument;
  if(!doc.storage_path){
    const {renderPatientDocument}=await import('./patient-document.server');
    // Permission was checked by the locked, audited SQL function before privileged storage.
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    const path=`${doc.booking_id}/${doc.id}.pdf`;
    const upload=await supabaseAdmin.storage.from('patient-documents').upload(path,renderPatientDocument(doc),{contentType:'application/pdf',upsert:true});
    if(upload.error)throw new Error('Document numéroté créé, mais archivage interrompu. Réessayez pour terminer sans créer de doublon.');
    const saved=await supabaseAdmin.from('patient_documents').update({storage_path:path}).eq('id',doc.id).is('storage_path',null);
    if(saved.error)throw new Error('Archivage non confirmé. Réessayez.');
    doc.storage_path=path;
  }
  return doc;
});
export const getPatientDocuments=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({bookingId:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
  const {data:allowed,error:access}=await context.supabase.rpc('can_access_booking',{_booking_id:data.bookingId});if(access||!allowed)throw new Error('Accès aux documents refusé.');
  const {data:docs,error}=await context.supabase.from('patient_documents').select('*').eq('booking_id',data.bookingId).order('created_at');if(error)throw new Error('Documents indisponibles.');return docs as unknown as PatientDocument[];
});
export const sendPatientDocumentEmail=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({id:z.string().uuid(),requestId:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
  const {data:row,error}=await context.supabase.from('patient_documents').select('*').eq('id',data.id).single();if(error||!row?.storage_path)throw new Error('Document inaccessible ou non archivé.');
  const doc=row as unknown as PatientDocument;const email=z.string().email().safeParse(doc.snapshot.recipient.email);if(!email.success)throw new Error('Adresse e-mail du destinataire manquante.');
  const signed=await context.supabase.storage.from('patient-documents').createSignedUrl(row.storage_path,86400);if(signed.error||!signed.data)throw new Error('Lien de téléchargement indisponible.');
  const {sendTemplateEmail}=await import('./email-templates/send-email');
  const result=await sendTemplateEmail('patient-document',email.data,{templateData:{number:doc.number,url:signed.data.signedUrl},idempotencyKey:`document-${doc.id}-${data.requestId}`});
  if(!result.sent)throw new Error('Cette adresse ne peut pas recevoir les e-mails de l’application.');
  return {sent:true};
});