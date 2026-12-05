import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { periodSchema,inBrusselsPeriod } from './team-period';
import { isCalendarHolidayLabel } from './accounting-review';
import { extractBelgianPostalCode, isCabinetAddress } from './appointment-title';

const normKey=(last:string,first:string)=>`${last} ${first}`.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const bookingDirectPostal=(b:{location?:string|null;address?:string|null;notes?:string|null;access_notes?:string|null})=>
 b.location==='cabinet'||isCabinetAddress(b.address)
  ?'1860'
  :extractBelgianPostalCode(b.address)||extractBelgianPostalCode(b.notes)||extractBelgianPostalCode(b.access_notes)||extractBelgianPostalCode(b.address,{allowCityMatch:true});

export const getTeamPeriod = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>periodSchema.parse(d)).handler(async ({data,context})=>{
  const {data:allowed,error:accessError}=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
  if(accessError||!allowed) throw new Error('Votre session a expiré ou votre accès est refusé. Reconnectez-vous.');
  const [{data:admin},{data:members,error:memberError}]=await Promise.all([context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),context.supabase.from('team_members').select('id,user_id,display_name,is_public').eq('active',true)]);
  if(memberError) throw new Error('Les praticiennes ne peuvent pas être chargées.');
  const visible=admin?members??[]:(members??[]).filter(m=>m.user_id===context.userId);
  const names=visible.map(m=>m.display_name.toLowerCase());
  const selected=data.practitioners.length?names.filter(n=>data.practitioners.some(p=>p.toLowerCase()===n)):names;
  const {data:bookings,error}=await context.supabase.from('bookings').select('id,starts_at,ends_at,practitioner,location,first_name,last_name,birth_date,address,sector,notes,status,phone,email,access_notes,referral,origin,deposit_paid_cents,cancellation_fee_cents,reschedule_count,rescheduled_at').is('purged_at',null).gte('starts_at',new Date(Date.parse(data.from)-7200000).toISOString()).lt('starts_at',new Date(Date.parse(data.until)+86400000).toISOString()).order('starts_at');
  if(error) { console.error('Lecture des rendez-vous de l’équipe impossible', error); throw new Error('Les rendez-vous ne peuvent pas être chargés.'); }
  const rows=(bookings??[]).filter(b=>!isCalendarHolidayLabel(`${b.last_name} ${b.first_name}`)&&selected.includes(b.practitioner.toLowerCase())&&inBrusselsPeriod(b.starts_at,data.from,data.until));
  const {data:history,error:historyError}=await context.supabase.from('booking_history').select('id,booking_id,action,old_start,new_start,old_practitioner,new_practitioner').is('purged_at',null).in('action',['déplacement','modification']).gte('old_start',new Date(Date.parse(data.from)-7200000).toISOString()).lt('old_start',new Date(Date.parse(data.until)+86400000).toISOString());
  if(historyError)throw new Error('L’historique ne peut pas être chargé.');
  const ids=[...new Set((history??[]).map(h=>h.booking_id))];
  const oldRows=ids.length?await context.supabase.from('bookings').select('id,first_name,last_name,birth_date,practitioner,location,address,sector,notes,access_notes,starts_at,ends_at').is('purged_at',null).in('id',ids):{data:[]};
  const needPostal=[...rows,...(oldRows.data??[])].filter(b=>!bookingDirectPostal(b));
  const postalByIdentity=new Map<string,string>();
  if(needPostal.length){
    const lastNames=[...new Set(needPostal.map(b=>b.last_name.trim()).filter(Boolean))];
    const lastNameFilters=lastNames.map(n=>`last_name.ilike.${n.replace(/[,()*%]/g,'')}`).filter(f=>!f.endsWith('.'));
    const [tpRes,sibRes]=await Promise.all([
      lastNameFilters.length?context.supabase.from('team_patients').select('first_name,last_name,record').or(lastNameFilters.join(',')):Promise.resolve({data:[]}),
      lastNameFilters.length?context.supabase.from('bookings').select('first_name,last_name,location,address,notes,access_notes').is('purged_at',null).or(lastNameFilters.join(',')).order('starts_at',{ascending:false}).limit(400):Promise.resolve({data:[]}),
    ]);
    for(const tp of (tpRes.data??[]) as {first_name:string;last_name:string;record:Record<string,unknown>|null}[]){
      const d=tp.record;if(!d)continue;
      const cp=extractBelgianPostalCode(String(d['cp']??''))||extractBelgianPostalCode(String(d['adresse']??''))||extractBelgianPostalCode(String(d['commune']??''),{allowCityMatch:true});
      if(cp){
        const k=normKey(tp.last_name,tp.first_name);
        if(k&&!postalByIdentity.has(k))postalByIdentity.set(k,cp);
      }
    }
    for(const s of (sibRes.data??[]) as {first_name:string;last_name:string;location:string;address:string|null;notes:string|null;access_notes:string|null}[]){
      const cp=extractBelgianPostalCode(s.address)||extractBelgianPostalCode(s.notes)||extractBelgianPostalCode(s.access_notes)||extractBelgianPostalCode(s.address,{allowCityMatch:true});
      if(cp&&!isCabinetAddress(s.address)){
        const k=normKey(s.last_name,s.first_name);
        if(k&&!postalByIdentity.has(k))postalByIdentity.set(k,cp);
      }
    }
  }
  const resolvePostal=(b:{id:string;first_name:string;last_name:string;location?:string|null;address?:string|null;notes?:string|null;access_notes?:string|null})=>
    bookingDirectPostal(b)||postalByIdentity.get(normKey(b.last_name,b.first_name))||null;
  const enrichedRows=rows.map(b=>({...b,postal_code:resolvePostal(b)}));
  const past=(history??[]).filter(h=>{
    if(!h.old_start||!inBrusselsPeriod(h.old_start,data.from,data.until))return false;
    const reassigned=Boolean(h.old_practitioner&&h.new_practitioner&&h.old_practitioner.toLowerCase()!==h.new_practitioner.toLowerCase());
    return h.old_start!==h.new_start||reassigned;
  }).flatMap(h=>{
    const b=oldRows.data?.find(b=>b.id===h.booking_id);
    const histPractitioner=h.old_practitioner||b?.practitioner||'';
    return b&&histPractitioner&&selected.includes(histPractitioner.toLowerCase())?[{...h,first_name:b.first_name,last_name:b.last_name,birth_date:b.birth_date,location:b.location,address:b.address,sector:b.sector,notes:b.notes,access_notes:b.access_notes,postal_code:resolvePostal(b),practitioner:histPractitioner}]:[];
  });
  return {isAdmin:!!admin,members:visible,bookings:enrichedRows,history:past};
});