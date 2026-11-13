import { describe, expect, it } from 'vitest';
import { availabilitySlots, paddedBooking, TRAVEL_MINUTES, type Window, type Occupancy } from './availability';
import { brusselsToUtc } from './booking-rules';
const date='2026-11-16';
const t=(hour:number,minute=0)=>brusselsToUtc(date,hour*60+minute);
const w:Window={id:'window',member_id:'peggy',weekday:1,exception_date:null,starts:'09:00',ends:'18:00',kind:'cabinet',sectors:[],active:true};
const b:Occupancy={id:'booking',practitioner:'Peggy',location:'domicile',starts_at:new Date(t(11)).toISOString(),ends_at:new Date(t(12)).toISOString()};
const args={date,memberId:'peggy',name:'Peggy',location:'cabinet' as const,windows:[w],bookings:[] as Occupancy[],duration:45,now:t(5),cabinetOpen:t(9),cabinetClose:t(18)};
describe('Disponibilités sécurisées',()=>{
  it('ne propose aucun créneau sans plage autorisée',()=>expect(availabilitySlots({...args,windows:[]})).toEqual([]));
  it.each(['Peggy','Lucie','Sophie'])('verrouille le jour off de %s pour les deux lieux',name=>{
    for(const location of ['cabinet','domicile'] as const) expect(availabilitySlots({...args,name,location,windows:[{...w,kind:'flexible'},{...w,id:'off',kind:'indisponible',starts:'00:00',ends:'23:59'}]})).toEqual([]);
  });
  it('un jour off récurrent ne peut pas être contourné par une exception',()=>expect(availabilitySlots({...args,windows:[{...w,kind:'indisponible'},{...w,id:'exception',exception_date:date,weekday:null}]})).toEqual([]));
  it('bloque exactement 30 minutes avant et après un domicile',()=>{expect(TRAVEL_MINUTES).toBe(30);expect(paddedBooking(b)).toEqual({start:t(10,30),end:t(12,30)});const slots=availabilitySlots({...args,bookings:[b]});expect(slots).not.toContain(t(10,30));expect(slots).toContain(t(12,45));});
  it('une réservation cabinet bloque la même praticienne à domicile',()=>expect(availabilitySlots({...args,location:'domicile',duration:60,windows:[{...w,kind:'domicile'}],bookings:[{...b,location:'cabinet'}]})).not.toContain(t(11)));
  it('un fauteuil occupé par Lucie bloque le cabinet pour Peggy',()=>expect(availabilitySlots({...args,bookings:[{...b,practitioner:'Lucie',location:'cabinet'}]})).not.toContain(t(11,15)));
  it('la capacité peut autoriser deux fauteuils',()=>expect(availabilitySlots({...args,capacity:2,bookings:[{...b,practitioner:'Lucie',location:'cabinet'}]})).toContain(t(11,15)));
  it('la première réservation fixe le lieu de la plage flexible',()=>expect(availabilitySlots({...args,windows:[{...w,kind:'flexible'}],bookings:[b]})).toEqual([]));
  it('les secteurs de tournée excluent un autre secteur',()=>expect(availabilitySlots({...args,location:'domicile',windows:[{...w,kind:'domicile',sectors:['meise-grimbergen']}],sector:'bruxelles-est'})).toEqual([]));
  it('les plages domicile ne sont pas utilisées pour combler le cabinet',()=>expect(availabilitySlots({...args,windows:[{...w,kind:'domicile'}]})).toEqual([]));
  it('une tournée prioritaire bloque un cabinet simultané',()=>expect(availabilitySlots({...args,windows:[w,{...w,id:'tour',kind:'domicile'}]})).toEqual([]));
});