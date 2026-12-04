import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { periodSchema,inBrusselsPeriod } from './team-period';
import { isCalendarHolidayLabel } from './accounting-review';
export const getTeamPeriod = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>periodSchema.parse(d)).handler(async ({data,context})=>{
  const {data:allowed,error:accessError}=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
  if(accessError||!allowed) throw new Error('Votre session a expiré ou votre accès est refusé. Reconnectez-vous.');
  const [{data:admin},{data:members,error:memberError}]=await Promise.all([context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),context.supabase.from('team_members').select('id,user_id,display_name,is_public').eq('active',true)]);
  if(memberError) throw new Error('Les praticiennes ne peuvent pas être chargées.');
  const visible=admin?members??[]:(members??[]).filter(m=>m.user_id===context.userId);
  const names=visible.map(m=>m.display_name.toLowerCase());
  const selected=data.practitioners.length?names.filter(n=>data.practitioners.some(p=>p.toLowerCase()===n)):names;
  const {data:bookings,error}=await context.supabase.from('bookings').select('id,starts_at,ends_at,practitioner,location,first_name,last_name,birth_date,address,status,phone,email,access_notes,referral,origin,deposit_paid_cents,cancellation_fee_cents,reschedule_count,rescheduled_at').is('purged_at',null).gte('starts_at',new Date(Date.parse(data.from)-7200000).toISOString()).lt('starts_at',new Date(Date.parse(data.until)+86400000).toISOString()).order('starts_at');
  if(error) { console.error('Lecture des rendez-vous de l’équipe impossible', error); throw new Error('Les rendez-vous ne peuvent pas être chargés.'); }
  const rows=(bookings??[]).filter(b=>!isCalendarHolidayLabel(`${b.last_name} ${b.first_name}`)&&selected.includes(b.practitioner.toLowerCase())&&inBrusselsPeriod(b.starts_at,data.from,data.until));
  const {data:history,error:historyError}=await context.supabase.from('booking_history').select('id,booking_id,action,old_start,new_start,old_practitioner,new_practitioner').is('purged_at',null).in('action',['déplacement','modification']).gte('old_start',new Date(Date.parse(data.from)-7200000).toISOString()).lt('old_start',new Date(Date.parse(data.until)+86400000).toISOString());
  if(historyError)throw new Error('L’historique ne peut pas être chargé.');
  const ids=[...new Set((history??[]).map(h=>h.booking_id))];
  const oldRows=ids.length?await context.supabase.from('bookings').select('id,first_name,last_name,practitioner,starts_at,ends_at').is('purged_at',null).in('id',ids):{data:[]};
  const past=(history??[]).filter(h=>{
    if(!h.old_start||!inBrusselsPeriod(h.old_start,data.from,data.until))return false;
    const reassigned=Boolean(h.old_practitioner&&h.new_practitioner&&h.old_practitioner.toLowerCase()!==h.new_practitioner.toLowerCase());
    return h.old_start!==h.new_start||reassigned;
  }).flatMap(h=>{
    const b=oldRows.data?.find(b=>b.id===h.booking_id);
    const histPractitioner=h.old_practitioner||b?.practitioner||'';
    return b&&histPractitioner&&selected.includes(histPractitioner.toLowerCase())?[{...h,first_name:b.first_name,last_name:b.last_name,practitioner:histPractitioner}]:[];
  });
  return {isAdmin:!!admin,members:visible,bookings:rows,history:past};
});