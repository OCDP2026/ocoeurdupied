import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { documentSchema,type PatientDocument } from './patient-document';
import type { Json } from '@/integrations/supabase/types';
export const createPatientDocument=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>documentSchema.parse(d)).handler(async({data,context})=>{
  const {data:prepared,error}=await context.supabase.rpc('prepare_patient_document',{_booking_id:data.bookingId,_kind:data.kind,_amount:data.amount,_parking:data.parking,_method:data.method,_issuer:{...data.issuer,bce:data.issuer.bce.replace(/[.\s]/g,'')} as Json});
  if(error||!prepared)throw new Error('Document refusé. Vérifiez vos accès, le rendez-vous et les montants.');
  const doc=prepared as unknown as PatientDocument;
  if(!doc.storage_path){
    const {renderPatientDocument,documentLogo}=await import('./patient-document.server');
    // Permission was checked by the locked, audited SQL function before privileged storage.
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    const path=`${doc.booking_id}/${doc.id}.pdf`;
    const upload=await supabaseAdmin.storage.from('patient-documents').upload(path,renderPatientDocument(doc,await documentLogo()),{contentType:'application/pdf',upsert:true});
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
export const refreshPatientDocumentPdf=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({id:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
  const {data:row,error}=await context.supabase.from('patient_documents').select('*').eq('id',data.id).single();
  if(error||!row)throw new Error('Document inaccessible.');
  const {data:allowed,error:access}=await context.supabase.rpc('can_access_booking',{_booking_id:row.booking_id});
  if(access||!allowed)throw new Error('Accès refusé.');
  const doc=row as unknown as PatientDocument;
  const {renderPatientDocument,documentLogo}=await import('./patient-document.server');
  const bytes=renderPatientDocument(doc,await documentLogo());
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const path=`${doc.booking_id}/${doc.id}-presentation-${crypto.randomUUID()}.pdf`;
  const upload=await supabaseAdmin.storage.from('patient-documents').upload(path,bytes,{contentType:'application/pdf',upsert:false});
  if(upload.error)throw new Error('Le nouveau PDF ne peut pas être archivé.');
  const saved=await supabaseAdmin.from('patient_documents').update({storage_path:path}).eq('id',doc.id).eq('storage_path',row.storage_path??'');
  if(saved.error)throw new Error('Présentation non enregistrée.');
  return {...doc,storage_path:path};
});
export const sendPatientDocumentEmail=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({id:z.string().uuid(),requestId:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
  const {data:row,error}=await context.supabase.from('patient_documents').select('*').eq('id',data.id).single();if(error||!row?.storage_path)throw new Error('Document inaccessible ou non archivé.');
  const doc=row as unknown as PatientDocument;const email=z.string().email().safeParse(doc.snapshot.recipient.email);if(!email.success)throw new Error('Adresse e-mail du destinataire manquante.');
  const {financialDownloadLink}=await import('./document-links.server');const url=await financialDownloadLink(doc.id);
  const {sendTemplateEmail}=await import('./email-templates/send-email');
  const result=await sendTemplateEmail('patient-document',email.data,{templateData:{number:doc.number,url},idempotencyKey:`document-${doc.id}-${data.requestId}`});
  if(!result.sent)throw new Error('Cette adresse ne peut pas recevoir les e-mails de l’application.');
  return {sent:true};
});