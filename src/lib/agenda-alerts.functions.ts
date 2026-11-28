import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
export const getAgendaAlerts=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const allowed=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
  if(allowed.error||!allowed.data)throw new Error('Accès refusé.');
  const result=await context.supabase.from('booking_history').select('id,booking_id,action,actor_name,created_at,change_reason,old_start,new_start').in('action',['création','modification','déplacement','annulation']).order('created_at',{ascending:false}).limit(100);
  if(result.error)throw new Error('Les alertes ne peuvent pas être chargées.');
  const ids=[...new Set((result.data??[]).map(r=>r.booking_id))];
  const bookings=ids.length?await context.supabase.from('bookings').select('id,last_name,first_name,birth_date,practitioner').in('id',ids):{data:[],error:null};
  if(bookings.error)throw new Error('Identification des rendez-vous indisponible.');
  return (result.data??[]).flatMap(r=>{const b=bookings.data?.find(b=>b.id===r.booking_id);return b?[{...r,patient:b}]:[];});
});