import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
export const getAgendaAlerts=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const allowed=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
  if(allowed.error||!allowed.data)throw new Error('Accès refusé.');
  const result=await context.supabase.from('booking_history').select('id,booking_id,action,actor_name,created_at,change_reason,old_start,new_start').in('action',['création','modification','déplacement','annulation']).order('created_at',{ascending:false}).limit(40);
  if(result.error)throw new Error('Les alertes ne peuvent pas être chargées.');
  return result.data;
});