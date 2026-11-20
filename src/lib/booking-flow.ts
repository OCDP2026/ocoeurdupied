export function addressComplete(address: {street:string;postalCode:string;city:string}) {
  return address.street.trim().length >= 3 && /\d/.test(address.street) && /^[1-9]\d{3}$/.test(address.postalCode) && address.city.trim().length >= 2;
}
export function canSearchAvailability(location:'cabinet'|'domicile',address:{street:string;postalCode:string;city:string}) {
  return location === 'cabinet' || addressComplete(address);
}
type BookingPractitioner = 'peggy'|'lucie'|'sophie';
export function availabilityPractitioner(adminView:boolean, own:BookingPractitioner|null, selected?:BookingPractitioner) {
  return adminView ? null : own ?? selected ?? undefined;
}
export type CalendarView = 'jour'|'semaine'|'mois';
export function calendarDays(start:string, view:CalendarView) {
  const count=view==='jour'?1:view==='semaine'?7:new Date(Date.UTC(Number(start.slice(0,4)),Number(start.slice(5,7)),0)).getUTCDate();
  const first=view==='mois'?`${start.slice(0,7)}-01`:start;
  return Array.from({length:count},(_,i)=>new Date(Date.parse(first)+i*86400000).toISOString().slice(0,10));
}