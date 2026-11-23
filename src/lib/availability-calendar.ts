import { brusselsToUtc } from './booking-rules';
export type DatedWindow = { id:string; exception_date:string|null; weekday?:number|null; starts:string; ends:string; kind:string; active:boolean; sectors:string[] };
export const availabilityEventId = (id:string) => `off${id.replaceAll('-','')}`;
export const isAvailabilityMirror = (id:string,uid?:string) => /^off[0-9a-f]{32}(?:_|@|$)/.test(id)||/^off[0-9a-f]{32}@/.test(uid??'');
export function availabilityCalendarPeriod(w:DatedWindow, occurrenceDate?:string) {
  const date=occurrenceDate??w.exception_date;
  if(!date)return null;
  if(w.starts.slice(0,5)==='00:00'&&w.ends.slice(0,5)==='23:59') {
    const end=new Date(`${date}T12:00:00Z`);end.setUTCDate(end.getUTCDate()+1);
    return {start:{date},end:{date:end.toISOString().slice(0,10)}};
  }
  const minutes=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
  return {start:{dateTime:new Date(brusselsToUtc(date,minutes(w.starts))).toISOString(),timeZone:'Europe/Brussels'},end:{dateTime:new Date(brusselsToUtc(date,minutes(w.ends))).toISOString(),timeZone:'Europe/Brussels'}};
}
export function availabilityOccurrenceDates(w:DatedWindow,from:string,until:string) {
  if(w.exception_date)return w.exception_date>=from&&w.exception_date<=until?[w.exception_date]:[];
  const dates:string[]=[];
  for(const day=new Date(`${from}T12:00:00Z`);day.toISOString().slice(0,10)<=until;day.setUTCDate(day.getUTCDate()+1)){
    if(day.getUTCDay()===w.weekday)dates.push(day.toISOString().slice(0,10));
  }
  return dates;
}
export function availabilityGoogleBody(practitioner:string,w:DatedWindow,anchor:string) {
  const first=availabilityOccurrenceDates(w,anchor,new Date(Date.parse(`${anchor}T12:00:00Z`)+6*86400000).toISOString().slice(0,10))[0];
  const period=availabilityCalendarPeriod(w,w.exception_date??first);if(!period)return null;
  const clearOtherType=(d:{date?:string;dateTime?:string;timeZone?:string})=>d.date?{...d,dateTime:null,timeZone:null}:{...d,date:null};
  return {summary:`Indisponibilité ${practitioner[0]?.toUpperCase()}${practitioner.slice(1)}`,start:clearOtherType(period.start),end:clearOtherType(period.end),recurrence:w.exception_date?[]:['RRULE:FREQ=WEEKLY'],transparency:'opaque',status:'confirmed',extendedProperties:{private:{ocdpWindowId:w.id}}};
}