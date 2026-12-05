import { describe, expect, it } from 'vitest';
import { buildExternalP3Card, parseExternalEventDetails, savedFicheForEvent } from './external-event-fiche';

const fiches = [
  { id: 'a', last_name: 'Ô Coeur du Pied', first_name: 'Agenda', practitioner: 'Peggy', rdv: '2026-11-24T09:00' },
  { id: 'b', last_name: 'Dupont', first_name: 'Marie', practitioner: 'Lucie', rdv: null },
];

describe('savedFicheForEvent', () => {
  it('utilise la source Doctoranytime de la fiche même si le titre Google est incomplet', () => {
    const card = buildExternalP3Card({ id:'da', title:'Lucas Noël', start:'2026-12-22T08:00:00Z', end:'2026-12-22T09:00:00Z', allDay:false, practitioner:'Lucie', description:'', location:'' }, { id:'p', last_name:'Noël', first_name:'Lucas', practitioner:'Lucie', record:{ ficheACompleter:true, referral:'Doctoranytime', source:{ kind:'doctoranytime', rdv:'2026-12-22T09:00' } } });
    expect(card.originLabel).toBe('D');
  });
  it('finds the Doctoranytime fiche of the same appointment time and practitioner', () => {
    expect(savedFicheForEvent({ start: '2026-11-24T08:00:00Z', title: 'Rendez-vous', practitioner: 'Peggy' }, fiches)?.id).toBe('a');
  });
  it('does not open another practitioner fiche at the same time', () => {
    expect(savedFicheForEvent({ start: '2026-11-24T08:00:00Z', title: 'Rendez-vous', practitioner: 'Lucie' }, fiches)).toBeNull();
  });
  it('falls back to the full name written in the event title', () => {
    expect(savedFicheForEvent({ start: '2026-11-30T10:00:00Z', title: 'DUPONT Marie - domicile', practitioner: 'Lucie' }, fiches)?.id).toBe('b');
  });
  it('Admin retrouve la fiche Moulaert chez Sophie malgré son rendez-vous Google chez Lucie', () => {
    const event = { start:'2026-11-26T11:00:00Z', title:'Benoit Moulaert / Phone: numéro', practitioner:'Lucie' };
    expect(savedFicheForEvent(event,[{id:'moulaert',last_name:'Moulaert',first_name:'Benoit',practitioner:'Sophie'}],true)?.practitioner).toBe('Sophie');
  });
  it('ne choisit pas une identité réattribuée ambiguë', () => {
    const event = { start:'2026-11-26T11:00:00Z', title:'Benoit Moulaert', practitioner:'Lucie' };
    expect(savedFicheForEvent(event,[{id:'a',last_name:'Moulaert',first_name:'Benoit',practitioner:'Sophie'},{id:'b',last_name:'Moulaert',first_name:'Benoit',practitioner:'Peggy'}],true)).toBeNull();
  });
  it('extrait téléphone, e-mail et libellé propre depuis un rendez-vous Google Agenda (ex. 24 novembre)', () => {
    const parsed = parseExternalEventDetails({
      title: 'Agenda Ô Coeur du Pied / Phone:+32476794309 / Email: agenda.ocdp@gmail.com',
      description: 'Agenda Ô Coeur du Pied / Phone:+32476794309 / Email: agenda.ocdp@gmail.com',
      location: '',
    });
    expect(parsed.displayName).toBe('Agenda Ô Coeur du Pied');
    expect(parsed.phone).toBe('+32476794309');
    expect(parsed.email).toBe('agenda.ocdp@gmail.com');
    expect(parsed.location).toBe('cabinet');
  });
  it('décode les entités HTML dans le téléphone d’un rendez-vous externe (ex. &#x2B;32)', () => {
    const parsed = parseExternalEventDetails({
      title: 'Brigitte Plumerel / Phone:&#x2B;32495757693 / Email: brigitte.plumerel@gmail.com',
      description: '',
      location: '',
    });
    expect(parsed.phone).toBe('+32495757693');
    expect(parsed.email).toBe('brigitte.plumerel@gmail.com');
  });
  it('construit une carte H3 unifiée enrichie par la fiche patient pour un rendez-vous Google', () => {
    const card = buildExternalP3Card(
      {
        id: 'ext-1',
        googleEventId: 'g-1',
        title: 'Agenda Ô Coeur du Pied / Phone:+32476794309 / Email: agenda.ocdp@gmail.com',
        start: '2026-11-24T08:00:00Z',
        end: '2026-11-24T09:00:00Z',
        allDay: false,
        practitioner: 'Peggy',
        description: 'Note test',
        location: '',
      },
      {
        id: 'p-1',
        last_name: 'Ô Coeur du Pied',
        first_name: 'Agendas',
        practitioner: 'Peggy',
        record: { naissance: '1976-10-10', tel: '+32476794309', email: 'agenda.ocdp@gmail.com', ficheACompleter: true, source: { rdv: '2026-11-24T09:00' } },
      },
    );
    expect(card.kind).toBe('external');
    if (card.kind !== 'external') throw new Error('attendu external');
    expect(card.patientId).toBe('p-1');
    expect(card.lastName).toBe('Ô Coeur du Pied');
    expect(card.firstName).toBe('Agendas');
    expect(card.birthDate).toBe('1976-10-10');
    expect(card.phone).toBe('+32476794309');
    expect(card.email).toBe('agenda.ocdp@gmail.com');
    expect(card.ficheACompleter).toBe(true);
  });
  it('conserve les horaires live Google pour un événement externe lié à une réservation', () => {
    const card = buildExternalP3Card(
      {
        id: 'ext-2',
        googleEventId: 'g-2',
        bookingId: 'b-1',
        title: 'Z6 - 1070 - DUPONT Marie',
        start: '2026-11-25T10:00:00Z',
        end: '2026-11-25T11:15:00Z',
        allDay: false,
        practitioner: 'Lucie',
        description: '',
        location: 'Rue Exemple 1, 1070 Anderlecht',
      },
      null,
      {
        id: 'b-1',
        starts_at: '2026-11-24T10:00:00Z',
        ends_at: '2026-11-24T11:15:00Z',
        practitioner: 'Peggy',
        first_name: 'Marie',
        last_name: 'Dupont',
        birth_date: '1980-05-05',
        location: 'domicile',
        address: 'Rue Exemple 1, 1070 Anderlecht',
        phone: '0470123456',
        email: 'marie@exemple.be',
        status: 'confirmed',
      },
    );
    expect(card.kind).toBe('booking');
    expect(card.bookingId).toBe('b-1');
    expect(card.startsAt).toBe('2026-11-25T10:00:00Z');
    expect(card.practitioner).toBe('Lucie');
    expect(card.phone).toBe('0470123456');
  });
});
