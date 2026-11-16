import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
export const updateCalendarDossierLinks=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const allowed=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
  const admin=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(allowed.error||!allowed.data||admin.error||!admin.data)throw new Error('Accès administratrice requis.');
  const result=await context.supabase.from('bookings').select('id,calendar_event_id,practitioner,first_name,last_name,birth_date,phone,email,address').not('calendar_event_id','is',null).limit(1000);
  if(result.error)throw new Error('Rendez-vous inaccessibles.');
  const {calendarDossierFields}=await import('./calendar-dossier.server');
  const {patchEvent,hasBookingCalendar}=await import('./google-calendar.server');
  let updated=0,failed=0;const failures:string[]=[];
  for(const b of result.data){
    if(!b.calendar_event_id||!hasBookingCalendar(b.practitioner.toLowerCase()))continue;
    try{
      const fields=await calendarDossierFields(b.id,{firstName:b.first_name,lastName:b.last_name,birthDate:b.birth_date,phone:b.phone,email:b.email??'',address:b.address});
      await patchEvent(b.practitioner.toLowerCase(),b.calendar_event_id,{description:fields.description});updated++;
    }catch(error){failed++;failures.push(error instanceof Error?error.message:'Lien non ajouté');}
  }
  return {updated,failed,failures};
});