import {describe,it,expect} from 'vitest';
import {CALENDAR_ASSIGNMENT_AUDIT,CALENDAR_REASSIGNED_MARKER,calendarAssignmentSchema,externalAppointmentChangeSummary,externalAppointmentEditSchema,readCalendarAssignment,supersededCalendarCopy} from './calendar-assignment';
describe('Réattribution des rendez-vous Google',()=>{
  const input={eventId:'event',source:'lucie',target:'sophie',expectedStart:'2026-11-26T11:00:00Z',expectedEnd:'2026-11-26T11:45:00Z',reason:'Prise en charge par Sophie'};
  it('accepte Lucie vers Sophie à la même heure avec une raison',()=>{expect(calendarAssignmentSchema.parse(input)).toMatchObject({source:'lucie',target:'sophie',expectedStart:'2026-11-26T11:00:00.000Z'});});
  it('exige une raison et une autre praticienne',()=>{expect(calendarAssignmentSchema.safeParse({...input,reason:''}).success).toBe(false);expect(calendarAssignmentSchema.safeParse({...input,target:'lucie'}).success).toBe(false);});
  it('préserve l’attribution d’origine Lucie dans l’historique',()=>{const entry={eventId:'event',source:'lucie',target:'sophie',start:input.expectedStart,end:input.expectedEnd,title:'Moulaert Benoit',reason:input.reason,state:'completed'};expect(readCalendarAssignment(CALENDAR_ASSIGNMENT_AUDIT+JSON.stringify(entry))).toMatchObject({source:'lucie',target:'sophie',title:'Moulaert Benoit'});});
  it('la copie iCal Lucie ne masque ni ne double le rendez-vous transféré chez Sophie',()=>{const copy={iCalUID:'same-event',practitioner:'lucie',start:{dateTime:input.expectedStart},end:{dateTime:input.expectedEnd}};const live={...copy,practitioner:'sophie',description:CALENDAR_REASSIGNED_MARKER};expect(supersededCalendarCopy(copy,[live])).toBe(true);expect(supersededCalendarCopy({...copy,iCalUID:'other-event'},[live])).toBe(false);});
  it('accepte une modification de date/heure ou d’adresse sur un rendez-vous Google sans changer de praticienne',()=>{
    const edit={eventId:'event',source:'peggy',target:'peggy',expectedStart:'2026-11-24T08:00:00Z',expectedEnd:'2026-11-24T09:00:00Z',start:'2026-11-24T09:00:00Z',end:'2026-11-24T10:00:00Z',locationMode:'domicile',address:'Rue Exemple 12, 1070 Anderlecht',locationChanged:true,reason:'Demande du patient'};
    expect(externalAppointmentEditSchema.parse(edit)).toMatchObject({source:'peggy',target:'peggy',locationMode:'domicile'});
    expect(externalAppointmentEditSchema.safeParse({...edit,start:edit.expectedStart,end:edit.expectedEnd,locationChanged:false}).success).toBe(false);
    expect(externalAppointmentEditSchema.safeParse({...edit,end:'2026-11-24T08:30:00Z'}).success).toBe(false);
    expect(externalAppointmentEditSchema.safeParse({...edit,address:'abc'}).success).toBe(false);
  });
  it('résume clairement chaque champ modifié sur un rendez-vous Google',()=>{
    const summary=externalAppointmentChangeSummary({source:'peggy',target:'lucie',expectedStart:'2026-11-24T08:00:00Z',expectedEnd:'2026-11-24T09:00:00Z',start:'2026-11-25T09:00:00Z',end:'2026-11-25T10:00:00Z',previousPlace:'Cabinet · Eeuwfeestlaan 6, 1860 Meise',nextPlace:'Rue Exemple 12, 1070 Anderlecht',locationChanged:true});
    expect(summary).toContain('Peggy → Lucie');
    expect(summary).toContain('24/11/2026');
    expect(summary).toContain('25/11/2026');
    expect(summary).toContain('Rue Exemple 12, 1070 Anderlecht');
  });
});describe('Formats de date et heure acceptés pour les rendez-vous Google', () => {
  it('accepte une heure enregistrée avec un fuseau court ou un espace', () => {
    const base = { eventId: 'event', source: 'lucie' as const, target: 'sophie' as const, expectedEnd: '2026-11-26 12:00:00+00', reason: 'Organisation' };
    expect(calendarAssignmentSchema.parse({ ...base, expectedStart: '2026-11-26 11:00:00+00' }).expectedStart).toBe('2026-11-26T11:00:00.000Z');
    expect(calendarAssignmentSchema.parse({ ...base, expectedStart: '2026-11-26T12:00:00+01:00' }).expectedStart).toBe('2026-11-26T11:00:00.000Z');
  });
  it('refuse une valeur qui n’est pas une date', () => {
    expect(() => calendarAssignmentSchema.parse({ eventId: 'e', source: 'lucie', target: 'sophie', expectedStart: 'demain', expectedEnd: 'x', reason: 'r' })).toThrow();
  });
});
