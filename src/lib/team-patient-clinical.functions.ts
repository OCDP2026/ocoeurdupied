import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {z} from 'zod';
import type {Patient} from './anamnesis/model';
export const exportStandaloneClinicalPdf=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({patientId:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
 const access=await context.supabase.rpc('can_access_standalone_photos',{_patient_id:data.patientId});
 if(access.error||!access.data)throw new Error('Accès clinique refusé.');
 const r=await context.supabase.from('team_patients').select('record,updated_at').eq('id',data.patientId).single();
 if(r.error||!r.data)throw new Error('Fiche inaccessible.');
 const {clinicalPdfWithPhotos}=await import('./clinical-pdf.server');
 const bytes=await clinicalPdfWithPhotos(r.data.record as unknown as Patient,r.data.updated_at,context.supabase);
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const path=`${data.patientId}/exports/${crypto.randomUUID()}.pdf`;
 const upload=await supabaseAdmin.storage.from('clinical-photos').upload(path,bytes,{contentType:'application/pdf',upsert:false});
 if(upload.error)throw new Error('Export indisponible.');
 const link=await context.supabase.storage.from('clinical-photos').createSignedUrl(path,3600);
 if(link.error||!link.data)throw new Error('Export inaccessible.');
 return {url:link.data.signedUrl};
});