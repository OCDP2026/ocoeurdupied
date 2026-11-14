import { expect,it } from 'vitest';
import { cabinetPresentNames } from './cabinet-priority';
import { brusselsToUtc } from './booking-rules';
const date='2026-11-16'; const now=brusselsToUtc(date,600);
const members=[{id:'peggy',display_name:'Peggy'},{id:'sophie',display_name:'Sophie'}];
const w={id:'w',member_id:'peggy',weekday:1,exception_date:null,starts:'08:30',ends:'13:00',kind:'cabinet',active:true,sectors:[]};
it('donne la priorité à Peggy déjà positionnée au cabinet sans affecter Sophie',()=>expect(cabinetPresentNames(date,now,members,[w],[])).toEqual(['Peggy']));
it('une demi-journée off annule la présence au cabinet',()=>expect(cabinetPresentNames(date,now,members,[w,{...w,id:'off',kind:'indisponible'}],[])).toEqual([]));
it('une tournée ne représente jamais une présence au cabinet',()=>expect(cabinetPresentNames(date,now,members,[{...w,kind:'domicile'}],[])).toEqual([]));