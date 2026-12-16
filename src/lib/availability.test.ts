import { describe, expect, it } from 'vitest';
import {
  availabilitySlots,
  CABINET_BLOCK_MINUTES,
  DOMICILE_BLOCK_MINUTES,
  paddedBooking,
  type Window,
  type Occupancy,
} from './availability';
import { brusselsToUtc } from './booking-rules';
const date='2026-11-16';
const t=(hour:number,minute=0)=>brusselsToUtc(date,hour*60+minute);
const w:Window={id:'window',member_id:'peggy',weekday:1,exception_date:null,starts:'09:00',ends:'18:00',kind:'cabinet',sectors:[],active:true};
const b:Occupancy={id:'booking',practitioner:'Peggy',location:'domicile',sector:'bruxelles-sud',starts_at:new Date(t(11)).toISOString(),ends_at:new Date(t(12)).toISOString()};
const args={date,memberId:'peggy',name:'Peggy',location:'cabinet' as const,windows:[w],bookings:[] as Occupancy[],duration:60,now:t(5),cabinetOpen:t(9),cabinetClose:t(18)};
describe('Disponibilités sécurisées',()=>{
  it.each(['Peggy','Lucie','Sophie'])('respecte exactement 08:30–13:00 pour %s', name=>{
    const slots=availabilitySlots({...args,name,cabinetOpen:t(8),windows:[{...w,starts:'08:30',ends:'13:00'}]});
    expect(slots).toEqual([t(8,30),t(9,30),t(10,30),t(11,30)]);
  });
  it('une tournée 08:30–13:00 ne propose aucun soin dépassant 13:00',()=>{
    expect(availabilitySlots({...args,location:'domicile',duration:90,windows:[{...w,kind:'domicile',starts:'08:30',ends:'13:00'}]})).toEqual([t(8,30),t(10,0),t(11,30)]);
  });
  it('respecte des heures libres à la minute sans arrondi ni passage entre demi-journées',()=>{
    expect(availabilitySlots({...args,cabinetOpen:t(8),windows:[{...w,starts:'08:37',ends:'10:37'},{...w,id:'afternoon',starts:'14:12',ends:'16:12'}]})).toEqual([t(8,37),t(9,37),t(14,12),t(15,12)]);
  });
  it('ne propose aucun créneau sans plage autorisée',()=>expect(availabilitySlots({...args,windows:[]})).toEqual([]));
  it.each(['Peggy','Lucie','Sophie'])('verrouille le jour off de %s pour les deux lieux',name=>{
    for(const location of ['cabinet','domicile'] as const) expect(availabilitySlots({...args,name,location,windows:[{...w,kind:'flexible'},{...w,id:'off',kind:'indisponible',starts:'00:00',ends:'23:59'}]})).toEqual([]);
  });
  it('un jour off récurrent ne peut pas être contourné par une exception',()=>expect(availabilitySlots({...args,windows:[{...w,kind:'indisponible'},{...w,id:'exception',exception_date:date,weekday:null}]})).toEqual([]));
  it('bloque strictement 1h00 au cabinet et 1h30 à domicile',()=>{
    expect(CABINET_BLOCK_MINUTES).toBe(60);
    expect(DOMICILE_BLOCK_MINUTES).toBe(90);
    expect(paddedBooking(b)).toEqual({start:t(11),end:t(12,30)});
    const cab:Occupancy={...b,location:'cabinet',starts_at:new Date(t(14)).toISOString(),ends_at:new Date(t(14,45)).toISOString()};
    expect(paddedBooking(cab)).toEqual({start:t(14),end:t(15)});
    const slotsCab=availabilitySlots({...args,bookings:[cab]});
    expect(slotsCab).not.toContain(t(14));
    expect(slotsCab).not.toContain(t(14,30));
    expect(slotsCab).toContain(t(13));
    expect(slotsCab).toContain(t(15));
    const slotsHome=availabilitySlots({...args,location:'domicile',duration:90,sector:'bruxelles-sud',windows:[{...w,kind:'domicile'}],bookings:[b]});
    expect(slotsHome).toContain(t(9));
    expect(slotsHome).not.toContain(t(10,30));
    expect(slotsHome).not.toContain(t(12));
    expect(slotsHome).toContain(t(13,30));
  });
  it('une visite à domicile ne verrouille pas la demi-journée pour une autre zone',()=>{
    const homeWin={...w,kind:'domicile'};
    const otherZone=availabilitySlots({...args,location:'domicile',duration:90,sector:'meise-grimbergen',windows:[homeWin],bookings:[b]});
    expect(otherZone).toContain(t(9));
    expect(otherZone).toContain(t(13,30));
    const externalBusy=availabilitySlots({...args,location:'domicile',duration:90,sector:'meise-grimbergen',windows:[homeWin],busy:[{start:t(11),end:t(12,30),isHome:true,sector:'bruxelles-sud'}]});
    expect(externalBusy).toContain(t(9));
    expect(externalBusy).not.toContain(t(11));
  });
  it('une réservation cabinet bloque la même praticienne à domicile',()=>expect(availabilitySlots({...args,location:'domicile',duration:75,windows:[{...w,kind:'domicile'}],bookings:[{...b,location:'cabinet'}]})).not.toContain(t(11)));
  it('un fauteuil occupé par Lucie bloque le cabinet pour Peggy pendant 1h00',()=>{
    const slots=availabilitySlots({...args,bookings:[{...b,practitioner:'Lucie',location:'cabinet',starts_at:new Date(t(11)).toISOString(),ends_at:new Date(t(11,45)).toISOString()}]});
    expect(slots).not.toContain(t(11));
    expect(slots).toContain(t(12));
  });
  it('le fauteuil reste unique même avec une ancienne capacité supérieure',()=>expect(availabilitySlots({...args,capacity:2,bookings:[{...b,practitioner:'Lucie',location:'cabinet'}]})).not.toContain(t(11)));
  it('une demi-journée off ne bloque pas les soins de l’après-midi',()=>{const slots=availabilitySlots({...args,windows:[w,{...w,id:'off',kind:'indisponible',starts:'00:00',ends:'13:00'}]});expect(slots).not.toContain(t(12));expect(slots).toContain(t(13));});
  it('une visite à domicile laisse le cabinet ouvert le reste de la plage « Cabinet + tournée »',()=>{const slots=availabilitySlots({...args,windows:[{...w,kind:'flexible'}],bookings:[b]});expect(slots).not.toContain(t(11));expect(slots).not.toContain(t(12));expect(slots).toContain(t(9));expect(slots).toContain(t(13));});
  it('les secteurs de tournée excluent un autre secteur',()=>expect(availabilitySlots({...args,location:'domicile',windows:[{...w,kind:'domicile',sectors:['meise-grimbergen']}],sector:'bruxelles-est'})).toEqual([]));
  it('les plages domicile ne sont pas utilisées pour combler le cabinet',()=>expect(availabilitySlots({...args,windows:[{...w,kind:'domicile'}]})).toEqual([]));
  it('une indisponibilité datée conserve les heures habituelles hors de sa plage',()=>{
    const slots=availabilitySlots({...args,windows:[w,{...w,id:'off',kind:'indisponible',weekday:null,exception_date:date,starts:'09:00',ends:'13:00'}]});
    expect(slots).not.toContain(t(9)); expect(slots).toContain(t(13));
  });
  it('une indisponibilité par zone ne bloque que cette zone à domicile',()=>{
    const windows=[{...w,kind:'flexible'},{...w,id:'off',kind:'indisponible',weekday:null,exception_date:date,sectors:['bruxelles-est']}];
    expect(availabilitySlots({...args,location:'domicile',sector:'bruxelles-est',windows})).toEqual([]);
    expect(availabilitySlots({...args,location:'domicile',sector:'meise-grimbergen',windows})).toContain(t(9));
    expect(availabilitySlots({...args,windows})).toContain(t(9));
  });
  it('une tournée prioritaire bloque un cabinet simultané',()=>expect(availabilitySlots({...args,windows:[w,{...w,id:'tour',kind:'domicile'}]})).toEqual([]));
});