import { brusselsToUtc } from './booking-rules';
export type DatedWindow = { id:string; exception_date:string|null; starts:string; ends:string; kind:string; active:boolean; sectors:string[] };
export const availabilityEventId = (id:string) => `off${id.replaceAll('-','')}`;
export function availabilityCalendarPeriod(w:DatedWindow) {
  if(!w.exception_date)return null;
  if(w.starts.slice(0,5)==='00:00'&&w.ends.slice(0,5)==='23:59') {
    const end=new Date(`${w.exception_date}T12:00:00Z`);end.setUTCDate(end.getUTCDate()+1);
    return {start:{date:w.exception_date},end:{date:end.toISOString().slice(0,10)}};
  }
  const minutes=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
  return {start:{dateTime:new Date(brusselsToUtc(w.exception_date,minutes(w.starts))).toISOString(),timeZone:'Europe/Brussels'},end:{dateTime:new Date(brusselsToUtc(w.exception_date,minutes(w.ends))).toISOString(),timeZone:'Europe/Brussels'}};
}