import { describe, expect, it } from 'vitest';
import { clinicalContactPatch } from './clinical-contact-sync';

describe('clinicalContactPatch', () => {
  it('reprend les coordonnées de Sonia Josse sur son rendez-vous à domicile', () => {
    expect(clinicalContactPatch({ email: 'sonia@peytier.be', tel: '0475370751', adresse: 'Kleinewinkellaan 32a' }, 'domicile')).toEqual({
      email: 'sonia@peytier.be',
      phone: '0475370751',
      address: 'Kleinewinkellaan 32a',
    });
  });

  it('ne remplace jamais l’adresse du cabinet par l’adresse du domicile du patient', () => {
    expect(clinicalContactPatch({ email: 'sonia@peytier.be', tel: '0475370751', adresse: 'Kleinewinkellaan 32a' }, 'cabinet')).toEqual({
      email: 'sonia@peytier.be',
      phone: '0475370751',
    });
  });

  it('ne remplace pas une coordonnée existante par un champ vide', () => {
    expect(clinicalContactPatch({ email: ' ', tel: '', adresse: null }, 'domicile')).toEqual({});
  });
});
