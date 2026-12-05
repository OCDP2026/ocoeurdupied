import { it, expect } from 'vitest';
import { deduplicateCalendarOccurrences, canEditCalendarUnavailability, canReadTeamCalendarOccurrence } from './external-calendar-policy';
const off = { id:'first', iCalUID:'cronofy-first', summary:'Indisponibilité', practitioner:'peggy', start:{dateTime:'2026-11-16T12:30:00+01:00'}, end:{dateTime:'2026-11-16T19:01:00+01:00'} };
it('affiche une seule indisponibilité Peggy même avec deux identifiants Cronofy', () => {
  expect(deduplicateCalendarOccurrences([off,{...off,id:'second',iCalUID:'cronofy-second'}])).toHaveLength(1);
});
it('ne fusionne pas les indisponibilités de deux praticiennes ou de deux horaires', () => {
  expect(deduplicateCalendarOccurrences([off,{...off,id:'lucie',practitioner:'lucie'},{...off,id:'later',start:{dateTime:'2026-11-17T12:30:00+01:00'}}])).toHaveLength(3);
});
it('privilégie la copie attribuée du rendez-vous Trilili et conserve les autres patients', () => {
  const visit={...off,summary:'Trilili',description:'Patient test',location:'Cabinet'};
  const {practitioner:_,...central}=visit;
  expect(deduplicateCalendarOccurrences([{...central,id:'central'},visit,{...visit,id:'other',iCalUID:'another-patient',description:'Autre patient'}]).map(e=>e.id)).toEqual(['first','other']);
});
it('autorise Peggy et Admin, mais pas Lucie, à modifier une indisponibilité Peggy', () => {
  expect(canEditCalendarUnavailability(false,'Peggy','peggy')).toBe(true);
  expect(canEditCalendarUnavailability(true,'Lucie','peggy')).toBe(true);
  expect(canEditCalendarUnavailability(false,'Lucie','peggy')).toBe(false);
  expect(canEditCalendarUnavailability(false,undefined,'peggy')).toBe(false);
  expect(canEditCalendarUnavailability(false,'Peggy',undefined)).toBe(false);
});
it('toute praticienne consulte les indisponibilités des collègues sans accéder à leurs patients', () => {
  expect(canReadTeamCalendarOccurrence(false,'Peggy','Lucie',true,true)).toBe(true);
  expect(canReadTeamCalendarOccurrence(false,'Peggy','Lucie',false,true)).toBe(false);
  expect(canReadTeamCalendarOccurrence(false,'Peggy','Lucie',false,false)).toBe(false);
});
it('Admin modifie les disponibilités de chacune des trois praticiennes', () => {
  for(const name of ['Peggy','Lucie','Sophie']) expect(canEditCalendarUnavailability(true,undefined,name)).toBe(true);
});
it('chaque praticienne modifie uniquement ses propres disponibilités', () => {
  for(const own of ['Peggy','Lucie','Sophie']) for(const target of ['Peggy','Lucie','Sophie']) expect(canEditCalendarUnavailability(false,own,target)).toBe(own===target);
});