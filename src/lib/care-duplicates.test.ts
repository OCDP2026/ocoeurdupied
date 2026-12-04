import { describe, expect, it } from 'vitest';
import { careOriginLabel, careOriginTitle, consolidateBookedCare } from './care-duplicates';

const base = {
  id: 'one', status: 'confirmed', practitioner: 'Peggy',
  starts_at: '2026-11-15T09:00:00+01:00', ends_at: '2026-11-15T09:45:00+01:00',
  first_name: 'VAN AUDENAERDE', last_name: 'Katlijn', birth_date: '1900-01-01',
  address: '', phone: '', email: null, referral: 'Import TimeTree', origin: 'internal', access_notes: '', notes: '',
};

describe('regroupement des rendez-vous', () => {
  it('regroupe nom et prénom inversés et conserve la vraie naissance et les coordonnées', () => {
    const rows = consolidateBookedCare([
      base,
      { ...base, id: 'two', first_name: 'Katlijn', last_name: 'Van Audenaerde', birth_date: '1980-04-12', phone: '0476000000', email: 'katlijn@example.be', address: 'Meise', notes: 'Note complète' },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ birth_date: '1980-04-12', phone: '0476000000', email: 'katlijn@example.be', address: 'Meise', merged_duplicates: 1 });
  });

  it('garde la fiche complète lorsque la ligne Doctoranytime brute est décalée de deux heures', () => {
    const rows = consolidateBookedCare([
      { ...base, id: 'raw', first_name: 'Meryem', last_name: 'Bakalli', access_notes: 'Meryem Bakalli / Phone: 0476000000 / Email: meryem@example.be' },
      { ...base, id: 'full', first_name: 'BAKALLI', last_name: 'meryem', starts_at: '2026-11-15T11:00:00+01:00', ends_at: '2026-11-15T11:45:00+01:00', address: 'Meise' },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toBe('full');
    expect(rows[0]?.access_notes).toContain('Email: meryem@example.be');
  });

  it('ne fusionne pas deux soins complets à des heures différentes ni deux naissances différentes', () => {
    expect(consolidateBookedCare([base, { ...base, id: 'later', starts_at: '2026-11-15T11:00:00+01:00' }])).toHaveLength(2);
    expect(consolidateBookedCare([{ ...base, birth_date: '1980-01-01' }, { ...base, id: 'other', birth_date: '1981-01-01' }])).toHaveLength(2);
  });

  it('affiche I, D, S ou T et leurs libellés exacts selon la provenance', () => {
    expect(careOriginLabel({ origin: 'doctoranytime', referral: null })).toBe('D');
    expect(careOriginLabel({ origin: 'site', referral: null })).toBe('S');
    expect(careOriginLabel({ origin: 'internal', referral: null })).toBe('I');
    expect(careOriginLabel({ origin: 'timetree', referral: null })).toBe('T');
    expect(careOriginLabel({ origin: 'internal', referral: 'Import TimeTree' })).toBe('T');
    expect(careOriginLabel({ origin: null, referral: 'Doctoranytime' })).toBe('D');
    expect(careOriginTitle('I')).toBe('Import interne');
    expect(careOriginTitle('D')).toBe('Doctoranytime');
    expect(careOriginTitle('S')).toBe('Site');
    expect(careOriginTitle('T')).toBe('TimeTree');
  });
});
