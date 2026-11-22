import { describe, expect, it } from 'vitest';
import { patientCalendarEvents, withoutLiveCalendarDuplicates, externalCalendarEvents } from './patient-calendar';

const booking = { id: 'appointment', starts_at: '2026-11-16T08:15:00Z', ends_at: '2026-11-16T09:00:00Z', practitioner: 'Peggy', first_name: 'Patient', last_name: 'Exemple', location: 'cabinet', status: 'confirmed' };
describe('patient calendar', () => {
  it('preserves the exact consultation times and assigned practitioner', () => {
    const [event] = patientCalendarEvents([booking], []);
    expect(event?.start).toBe('2026-11-16T08:15:00Z');
    expect(event?.end).toBe('2026-11-16T09:00:00Z');
    expect(event?.extendedProps.practitioner).toBe('Peggy');
  });
  it('keeps cancelled patient appointments archived', () => {
    expect(patientCalendarEvents([{ ...booking, status: 'cancelled' }], [])[0]?.extendedProps.archived).toBe(true);
  });
  it('contains no events when there are no patient appointments', () => {
    expect(patientCalendarEvents([], [])).toEqual([]);
  });
});

it('affiche le nouvel horaire Google sans doubler ni réécrire le rendez-vous enregistré',()=>{
  const external={id:'live',bookingId:booking.id,title:'Tiago',start:'2026-11-21T09:30:00Z',end:'2026-11-21T10:15:00Z',allDay:false,practitioner:'Lucie',description:'',location:''};
  expect(withoutLiveCalendarDuplicates([booking],[external])).toEqual([]);
  expect(externalCalendarEvents([external])[0]?.start).toBe('2026-11-21T09:30:00Z');
  expect(booking.starts_at).toBe('2026-11-16T08:15:00Z');
});

it('ne répète pas un rendez-vous revenu à son ancien horaire ni les mêmes traces de déplacement',()=>{
  const history={id:'one',booking_id:booking.id,old_start:booking.starts_at,first_name:'Patient',last_name:'Exemple',practitioner:'Peggy'};
  expect(patientCalendarEvents([booking],[history,{...history,id:'two'}])).toHaveLength(1);
  expect(patientCalendarEvents([booking],[{...history,old_start:'2026-11-17T08:15:00Z'},{...history,id:'two',old_start:'2026-11-17T08:15:00Z'}])).toHaveLength(2);
});