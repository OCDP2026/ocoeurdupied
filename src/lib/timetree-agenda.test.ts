import { describe, expect, it } from 'vitest';
import { agendaExternalTitle, buildAgendaItems, monthGridDays, practitionerTone, slotOccupant } from './timetree-agenda';

describe('timetree agenda rules', () => {
  it('affiche la zone et le code postal devant le patient externe et conserve Doctoranytime', () => {
    const event = { id:'da-1', title:'Z1 - 1070 - DUPONT Marie', start:'2026-12-22T08:00:00Z', end:'2026-12-22T09:00:00Z', allDay:false, practitioner:'Lucie', description:'Doctoranytime / Phone:+32000000000 / Email:marie@example.be', location:'1070 Anderlecht', originLabel:'D' as const };
    expect(agendaExternalTitle(event)).toBe('Z1 - 1070 - DUPONT Marie');
    expect(buildAgendaItems([], [], [event])[0]?.originLabel).toBe('D');
  });
  it('assigns Sophie blue, Peggy yellow, Lucie mauve and grey for moved or cancelled items', () => {
    expect(practitionerTone('Sophie')).toBe('sophie');
    expect(practitionerTone('Peggy')).toBe('peggy');
    expect(practitionerTone('Lucie')).toBe('lucie');
    expect(practitionerTone('Peggy', { archived: true })).toBe('grey');
    expect(practitionerTone('Lucie', { off: true })).toBe('lucie');
  });

  it('builds month grids starting on Monday with full 7-day weeks', () => {
    const cells = monthGridDays('2026-11-25');
    expect(cells.length % 7).toBe(0);
    expect(cells[0]?.iso).toBe('2026-10-26');
    expect(cells.some((c) => c.iso === '2026-11-25' && c.inMonth)).toBe(true);
    expect(cells.at(-1)?.isSunday).toBe(true);
  });

  it('keeps moved history cards in grey and sorts timed appointments chronologically', () => {
    const items = buildAgendaItems(
      [
        {
          id: 'b-1',
          starts_at: '2026-11-27T08:00:00Z',
          ends_at: '2026-11-27T08:45:00Z',
          last_name: 'Dupont',
          first_name: 'Marie',
          practitioner: 'Peggy',
          location: 'cabinet',
          status: 'confirmed',
        },
      ],
      [
        {
          id: 'h-1',
          booking_id: 'b-1',
          old_start: '2026-11-27T10:00:00Z',
          last_name: 'Dupont',
          first_name: 'Marie',
          practitioner: 'Peggy',
        },
      ],
      [],
    );
    expect(items).toHaveLength(2);
    expect(items[0]?.tone).toBe('peggy');
    expect(items[1]?.tone).toBe('grey');
    expect(items[1]?.historyId).toBe('h-1');
    expect(items[1]?.archived).toBe(true);
  });

  it('blocks 1h00 for cabinet, 1h15 for domicile, and immediately frees cancelled slots while keeping them grey', () => {
    const items = buildAgendaItems(
      [
        {
          id: 'lucie-14',
          starts_at: '2026-11-27T13:00:00Z',
          ends_at: '2026-11-27T13:45:00Z',
          last_name: 'Martin',
          first_name: 'Claire',
          practitioner: 'Lucie',
          location: 'cabinet',
          status: 'confirmed',
        },
        {
          id: 'peggy-11',
          starts_at: '2026-11-27T10:00:00Z',
          ends_at: '2026-11-27T11:00:00Z',
          last_name: 'Peeters',
          first_name: 'Jean',
          practitioner: 'Peggy',
          location: 'domicile',
          status: 'confirmed',
        },
        {
          id: 'cancelled-09',
          starts_at: '2026-11-27T08:00:00Z',
          ends_at: '2026-11-27T09:00:00Z',
          last_name: 'Annule',
          first_name: 'Paul',
          practitioner: 'Lucie',
          location: 'cabinet',
          status: 'cancelled',
        },
      ],
      [],
      [],
    );
    const lucieItems = items.filter((i) => i.practitioner === 'Lucie');
    expect(slotOccupant('14:00', lucieItems)?.bookingId).toBe('lucie-14');
    expect(slotOccupant('14:30', lucieItems)?.bookingId).toBe('lucie-14');
    expect(slotOccupant('15:00', lucieItems)).toBeUndefined();
    expect(lucieItems.find((i) => i.bookingId === 'cancelled-09')?.tone).toBe('grey');
    expect(slotOccupant('09:00', lucieItems)).toBeUndefined();
    expect(slotOccupant('09:30', lucieItems)).toBeUndefined();

    const peggyItems = items.filter((i) => i.practitioner === 'Peggy');
    expect(slotOccupant('11:00', peggyItems)?.bookingId).toBe('peggy-11');
    expect(slotOccupant('11:30', peggyItems)?.bookingId).toBe('peggy-11');
    expect(slotOccupant('12:00', peggyItems)?.bookingId).toBe('peggy-11');
    expect(slotOccupant('12:30', peggyItems)).toBeUndefined();
  });

  it('keeps a reassigned booking greyed for the previous practitioner without hiding the live mauve booking', () => {
    const items = buildAgendaItems(
      [
        {
          id: 'xyz-1',
          starts_at: '2026-12-22T08:00:00Z',
          ends_at: '2026-12-22T09:00:00Z',
          last_name: 'XYZ',
          first_name: 'Aaa',
          practitioner: 'Lucie',
          location: 'cabinet',
          status: 'confirmed',
        },
      ],
      [],
      [
        {
          id: 'ext-peggy-xyz',
          title: 'Z6 - 1190 - XYZ Aaa - 13.10.76',
          start: '2026-12-22T09:00:00+01:00',
          end: '2026-12-22T10:15:00+01:00',
          allDay: false,
          practitioner: 'Peggy',
          description: '',
          location: '',
          bookingId: 'xyz-1',
          cancelled: true,
          reassignedTo: 'Lucie',
        },
      ],
    );
    const lucieLive = items.find((i) => i.practitioner === 'Lucie' && i.kind === 'booking');
    const peggyGrey = items.find((i) => i.practitioner === 'Peggy' && i.kind === 'external');
    expect(lucieLive?.tone).toBe('lucie');
    expect(lucieLive?.archived).toBe(false);
    expect(peggyGrey?.tone).toBe('grey');
    expect(peggyGrey?.archived).toBe(true);
    expect(peggyGrey?.statusLabel).toBe('Réattribué à Lucie');
  });

  it('préfixe aussi les rendez-vous dont le code postal vient des notes, d’une fiche ou de l’historique', () => {
    const items = buildAgendaItems(
      [
        {
          id: 'hibchi-1',
          starts_at: '2026-12-14T13:00:00Z',
          ends_at: '2026-12-14T14:15:00Z',
          last_name: 'Hibchi',
          first_name: 'Khadija',
          birth_date: '1986-10-29',
          practitioner: 'Peggy',
          location: 'domicile',
          address: 'Rue des Coteaux 192',
          notes: '1030 - Hibchi Khadija - 29/10/1986 | ref doc',
          status: 'confirmed',
        },
      ],
      [
        {
          id: 'h-hibchi',
          booking_id: 'hibchi-1',
          old_start: '2026-12-14T09:00:00Z',
          last_name: 'Hibchi',
          first_name: 'Khadija',
          birth_date: '1986-10-29',
          practitioner: 'Lucie',
          location: 'domicile',
          address: 'Rue des Coteaux 192',
          postal_code: '1030',
        },
      ],
      [],
    );
    expect(items.find(i => i.bookingId === 'hibchi-1' && i.kind === 'booking')?.title).toBe('Z3 - 1030 - HIBCHI Khadija - 29.10.86');
    expect(items.find(i => i.historyId === 'h-hibchi')?.title).toBe('Z3 - 1030 - HIBCHI Khadija - 29.10.86');
  });
});