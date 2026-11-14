import { brusselsToUtc,timeToMinutes } from './booking-rules';
import type { Window,Occupancy } from './availability';
export function cabinetPresentNames(date:string,now:number,members:{id:string;display_name:string}[],windows:Window[],bookings:Occupancy[]) {
  const weekday=new Date(date+'T12:00:00Z').getUTCDay();
  return members.filter(m=>{
    const own=windows.filter(w=>w.active&&w.member_id===m.id);
    const matches=(w:Window)=>w.exception_date===date||(!w.exception_date&&w.weekday===weekday);
    const during=(w:Window)=>brusselsToUtc(date,timeToMinutes(w.starts))<=now&&brusselsToUtc(date,timeToMinutes(w.ends))>now;
    if(own.some(w=>matches(w)&&during(w)&&['indisponible','domicile'].includes(w.kind)))return false;
    const applicable=own.some(w=>w.exception_date===date)?own.filter(w=>w.exception_date===date):own.filter(matches);
    return applicable.some(w=>w.kind==='cabinet'&&during(w))||bookings.some(b=>b.location==='cabinet'&&b.practitioner.toLowerCase()===m.display_name.toLowerCase()&&Date.parse(b.starts_at)<=now&&Date.parse(b.ends_at)>now);
  }).map(m=>m.display_name);
}