import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { documentSchema,type PatientDocument } from './patient-document';
import type { Database, Json } from '@/integrations/supabase/types';
import type { SupabaseClient } from '@supabase/supabase-js';
// Copies the PDF into the patient's private Drive folder; failures never block the numbered document.
async function copyToDrive(supabase:SupabaseClient<Database>,doc:PatientDocument,bytes:Uint8Array){
  try{const {data:b}=await supabase.from('bookings').select('first_name,last_name,birth_date').eq('id',doc.booking_id).maybeSingle();
  const {archivePatientDocumentPdf}=await import('./clinical-drive.server');
  return await archivePatientDocumentPdf(doc,{nom:doc.snapshot.patient.nom||b?.last_name||'',prenom:doc.snapshot.patient.prenom||b?.first_name||'',naissance:b?.birth_date??''},bytes);}catch{return false;}
}
export const createPatientDocument=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>documentSchema.parse(d)).handler(async({data,context})=>{
  const {requireBillableBooking}=await import('./accounting-review.server');
  await requireBillableBooking(context.supabase,data.bookingId);
  const {data:prepared,error}=await context.supabase.rpc('prepare_patient_document',{_booking_id:data.bookingId,_kind:data.kind,_amount:data.amount,_parking:data.parking,_method:data.method,_issuer:{...data.issuer,bce:data.issuer.bce.replace(/[.\s]/g,'')} as Json});
  if(error||!prepared)throw new Error('Document refusé. Vérifiez vos accès, le rendez-vous et les montants.');
  const doc=prepared as unknown as PatientDocument;
  const isSophie=doc.snapshot.practitioner.trim().toLowerCase()==='sophie';
  const accountPatch={validation_status:'OK',...(data.collectedBySophie!==undefined?{collected_by_sophie:!isSophie&&Boolean(data.collectedBySophie)}:{}),updated_by:context.userId,updated_at:new Date().toISOString()};
  await context.supabase.from('booking_accounts').update(accountPatch).eq('booking_id',data.bookingId);
  if(!doc.storage_path){
    const {renderPatientDocument,documentLogo}=await import('./patient-document.server');
    // Permission was checked by the locked, audited SQL function before privileged storage.
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    const path=`${doc.booking_id}/${doc.id}.pdf`;
    const bytes=renderPatientDocument(doc,await documentLogo());
    const upload=await supabaseAdmin.storage.from('patient-documents').upload(path,bytes,{contentType:'application/pdf',upsert:true});
    if(upload.error)throw new Error('Document numéroté créé, mais archivage interrompu. Réessayez pour terminer sans créer de doublon.');
    const saved=await supabaseAdmin.from('patient_documents').update({storage_path:path}).eq('id',doc.id).is('storage_path',null);
    if(saved.error)throw new Error('Archivage non confirmé. Réessayez.');
    doc.storage_path=path;
    await copyToDrive(context.supabase,doc,bytes);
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
  await copyToDrive(context.supabase,{...doc,storage_path:path},bytes);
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
/** Personal, non-expiring (revocable) download link for a document, to paste in WhatsApp. RLS restricts access. */
export const getPatientDocumentLink=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({id:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
  const {data:row,error}=await context.supabase.from('patient_documents').select('id,storage_path').eq('id',data.id).single();if(error||!row?.storage_path)throw new Error('Document inaccessible ou non archivé.');
  const {financialDownloadLink}=await import('./document-links.server');return {url:await financialDownloadLink(row.id)};
});type BookingIdentity={id:string;first_name:string;last_name:string;birth_date:string|null;practitioner:string;starts_at:string};
/** Every invoice/receipt the caller may access (RLS: assigned practitioner or admin), with birth dates for search. */
export const listAllPatientDocuments=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data:allowed}=await context.supabase.rpc('is_team_member',{_user_id:context.userId});if(!allowed)throw new Error('Votre session a expiré. Reconnectez-vous.');
  const {data:docs,error}=await context.supabase.from('patient_documents').select('id,booking_id,number,kind,snapshot,storage_path,created_at').order('created_at',{ascending:false}).limit(2000);
  if(error)throw new Error('Les factures ne peuvent pas être chargées.');
  const ids=[...new Set((docs??[]).map(d=>d.booking_id))];
  const people:BookingIdentity[]=[];
  for(let i=0;i<ids.length;i+=200){const {data}=await context.supabase.from('bookings').select('id,first_name,last_name,birth_date,practitioner,starts_at').in('id',ids.slice(i,i+200));people.push(...(data??[]));}
  return (docs??[]).map(row=>{const d=row as unknown as PatientDocument;const b=people.find(p=>p.id===d.booking_id);const s=d.snapshot;
    return {id:d.id,bookingId:d.booking_id,number:d.number,kind:d.kind==='receipt'?'receipt' as const:'invoice' as const,createdAt:d.created_at,storagePath:d.storage_path,lastName:s.patient?.nom||b?.last_name||'',firstName:s.patient?.prenom||b?.first_name||'',birthDate:b?.birth_date??'',practitioner:s.practitioner||b?.practitioner||'',careDate:s.date||b?.starts_at||'',totalCents:(s.amount_cents??0)+(s.parking_cents??0),paymentMethod:s.payment_method??'',email:s.recipient?.email??'',phone:s.recipient?.tel??''};});
});
/** Admin-only: copies every archived invoice/receipt into its patient's Drive folder (idempotent). */
export const archiveAllDocumentsToDrive=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data:admin}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(!admin)throw new Error('Réservé à l’administration.');
  const {data:docs,error}=await context.supabase.from('patient_documents').select('*').not('storage_path','is',null);if(error)throw new Error('Documents indisponibles.');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  let copied=0,failed=0;
  for(const row of docs??[]){const doc=row as unknown as PatientDocument;if(!doc.storage_path)continue;
    const file=await supabaseAdmin.storage.from('patient-documents').download(doc.storage_path);
    if(file.error||!file.data){failed++;continue;}
    if(await copyToDrive(context.supabase,doc,new Uint8Array(await file.data.arrayBuffer())))copied++;else failed++;}
  return {copied,failed};
});
