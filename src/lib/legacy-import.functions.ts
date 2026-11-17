import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Patient } from './anamnesis/model';

async function requireAdmin(context:{supabase:import('@supabase/supabase-js').SupabaseClient;userId:string}){
 const {data,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 if(error||!data)throw new Error('Import réservé à l’administration.');
}
export const listLegacyPatientFolders=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 await requireAdmin(context);
 const {listLegacyFolders}=await import('./legacy-clinical.server');
 return listLegacyFolders();
});
export const importLegacyPatientFolder=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({folderId:z.string().regex(/^[A-Za-z0-9_-]{10,200}$/),lastName:z.string().trim().min(1).max(100),firstName:z.string().trim().min(1).max(100),birthDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).parse(d)).handler(async({data,context})=>{
 await requireAdmin(context);
 const found=await context.supabase.from('bookings').select('id,last_name,first_name').eq('birth_date',data.birthDate).ilike('last_name',data.lastName).ilike('first_name',data.firstName).order('starts_at',{ascending:false}).limit(1);
 const booking=found.data?.[0];
 if(found.error)throw new Error('Recherche du patient impossible.');
 if(!booking)return {ok:false as const,bookingId:null,error:'Aucun rendez-vous pour ce nom et cette date de naissance : encodez d’abord un rendez-vous, puis relancez l’import.'};
 const clinical=await context.supabase.rpc('read_clinical_dossier',{_booking_id:booking.id});
 if(clinical.error||!clinical.data)throw new Error('Fiche clinique inaccessible.');
 const {resumeLegacyClinical}=await import('./legacy-clinical.server');
 try{
  await resumeLegacyClinical(booking.id,context.supabase,clinical.data as unknown as {record:{dossier:Patient;version:number}|null},data.folderId);
 }catch(e){return {ok:false as const,bookingId:booking.id,error:e instanceof Error?e.message:'Import interrompu.'};}
 return {ok:true as const,bookingId:booking.id,error:''};
});
