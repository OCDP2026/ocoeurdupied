import { expect,it } from 'vitest';
import { addressComplete,calendarDays } from './booking-flow';
import { sectorForCode } from './home-sectors';
it('exige rue, numéro, code postal et commune avant les créneaux',()=>{
 expect(addressComplete({street:'Rue sans numéro',postalCode:'1860',city:'Meise'})).toBe(false);
 expect(addressComplete({street:'Rue 12',postalCode:'1860',city:'Meise'})).toBe(true);
});
it('la vue Jour contient seulement la date choisie',()=>expect(calendarDays('2026-11-15','jour')).toEqual(['2026-11-15']));
it('la vue Semaine contient sept jours',()=>expect(calendarDays('2026-11-15','semaine')).toHaveLength(7));
it('la vue Mois contient tous les jours du mois',()=>{expect(calendarDays('2026-11-15','mois')).toHaveLength(30);expect(calendarDays('2026-11-15','mois').at(-1)).toBe('2026-11-30');});
for(const [code,zone] of [['1090','Z1'],['1860','Z2'],['1800','Z3'],['1700','Z4'],['3080','Z5'],['1180','Z6'],['1500','Z7'],['3090','Z8']])it(`associe ${code} à ${zone}`,()=>expect(sectorForCode(code??'')?.name.slice(0,2)).toBe(zone));