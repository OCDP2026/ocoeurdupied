import { describe, expect, it } from 'vitest';
import { availabilitySlots, paddedBooking, TRAVEL_MINUTES, type Window, type Occupancy } from './availability';
import { brusselsToUtc } from './booking-rules';
const date='2026-11-16';
const t=(hour:number,minute=0)=>brusselsToUtc(date,hour*60+minute);
const w:Window={id:'window',member_id:'peggy',weekday:1,exception_date:null,starts:'09:00',ends:'18:00',kind:'cabinet',sectors:[],active:true};
const b:Occupancy={id:'booking',practitioner:'Peggy',location:'domicile',starts_at:new Date(t(11)).toISOString(),ends_at:new Date(t(12)).toISOString()};
const args={date,memberId:'peggy',name:'Peggy',location:'cabinet' as const,windows:[w],bookings:[] as Occupancy[],duration:45,now:t(5),cabinetOpen:t(9),cabinetClose:t(18)};
describe('Disponibilités sécurisées',()=>{
  it.each(['Peggy','Lucie','Sophie'])('respecte exactement 08:30–13:00 pour %s', name=>{
    const slots=availabilitySlots({...args,name,cabinetOpen:t(8),windows:[{...w,starts:'08:30',ends:'13:00'}]});
    expect(slots).toEqual([t(8,30),t(9,15),t(10),t(10,45),t(11,30),t(12,15)]);
  });
  it('une tournée 08:30–13:00 ne propose aucun soin dépassant 13:00',()=>{
    expect(availabilitySlots({...args,location:'domicile',duration:60,windows:[{...w,kind:'domicile',starts:'08:30',ends:'13:00'}]})).toEqual([t(8,30),t(9,30),t(10,30),t(11,30)]);
  });
  it('respecte des heures libres à la minute sans arrondi ni passage entre demi-journées',()=>{
    expect(availabilitySlots({...args,cabinetOpen:t(8),windows:[{...w,starts:'08:37',ends:'10:07'},{...w,id:'afternoon',starts:'14:12',ends:'15:42'}]})).toEqual([t(8,37),t(9,22),t(14,12),t(14,57)]);
  });
  it('ne propose aucun créneau sans plage autorisée',()=>expect(availabilitySlots({...args,windows:[]})).toEqual([]));
  it.each(['Peggy','Lucie','Sophie'])('verrouille le jour off de %s pour les deux lieux',name=>{
    for(const location of ['cabinet','domicile'] as const) expect(availabilitySlots({...args,name,location,windows:[{...w,kind:'flexible'},{...w,id:'off',kind:'indisponible',starts:'00:00',ends:'23:59'}]})).toEqual([]);
  });
  it('un jour off récurrent ne peut pas être contourné par une exception',()=>expect(availabilitySlots({...args,windows:[{...w,kind:'indisponible'},{...w,id:'exception',exception_date:date,weekday:null}]})).toEqual([]));
  it('bloque exactement 30 minutes avant et après un domicile',()=>{expect(TRAVEL_MINUTES).toBe(30);expect(paddedBooking(b)).toEqual({start:t(10,30),end:t(12,30)});const slots=availabilitySlots({...args,bookings:[b]});expect(slots).not.toContain(t(10,30));expect(slots).toContain(t(12,45));});
  it('une réservation cabinet bloque la même praticienne à domicile',()=>expect(availabilitySlots({...args,location:'domicile',duration:60,windows:[{...w,kind:'domicile'}],bookings:[{...b,location:'cabinet'}]})).not.toContain(t(11)));
  it('un fauteuil occupé par Lucie bloque le cabinet pour Peggy',()=>expect(availabilitySlots({...args,bookings:[{...b,practitioner:'Lucie',location:'cabinet'}]})).not.toContain(t(11,15)));
  it('le fauteuil reste unique même avec une ancienne capacité supérieure',()=>expect(availabilitySlots({...args,capacity:2,bookings:[{...b,practitioner:'Lucie',location:'cabinet'}]})).not.toContain(t(11,15)));
  it('une demi-journée off ne bloque pas les soins de l’après-midi',()=>{const slots=availabilitySlots({...args,windows:[w,{...w,id:'off',kind:'indisponible',starts:'00:00',ends:'13:00'}]});expect(slots).not.toContain(t(12,45));expect(slots).toContain(t(13,30));});
  it('la première réservation fixe le lieu de la plage flexible',()=>expect(availabilitySlots({...args,windows:[{...w,kind:'flexible'}],bookings:[b]})).toEqual([]));
  it('les secteurs de tournée excluent un autre secteur',()=>expect(availabilitySlots({...args,location:'domicile',windows:[{...w,kind:'domicile',sectors:['meise-grimbergen']}],sector:'bruxelles-est'})).toEqual([]));
  it('les plages domicile ne sont pas utilisées pour combler le cabinet',()=>expect(availabilitySlots({...args,windows:[{...w,kind:'domicile'}]})).toEqual([]));
  it('une indisponibilité datée conserve les heures habituelles hors de sa plage',()=>{
    const slots=availabilitySlots({...args,windows:[w,{...w,id:'off',kind:'indisponible',weekday:null,exception_date:date,starts:'09:00',ends:'13:00'}]});
    expect(slots).not.toContain(t(9)); expect(slots).toContain(t(13,30));
  });
  it('une indisponibilité par zone ne bloque que cette zone à domicile',()=>{
    const windows=[{...w,kind:'flexible'},{...w,id:'off',kind:'indisponible',weekday:null,exception_date:date,sectors:['bruxelles-est']}];
    expect(availabilitySlots({...args,location:'domicile',sector:'bruxelles-est',windows})).toEqual([]);
    expect(availabilitySlots({...args,location:'domicile',sector:'meise-grimbergen',windows})).toContain(t(9));
    expect(availabilitySlots({...args,windows})).toContain(t(9));
  });
  it('une tournée prioritaire bloque un cabinet simultané',()=>expect(availabilitySlots({...args,windows:[w,{...w,id:'tour',kind:'domicile'}]})).toEqual([]));
});