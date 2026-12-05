import { expect, it } from 'vitest';
import { hasStreetNumber, patientAddressError, patientAddressSaveError, canDeletePatient, knownPatientLocation } from './team-patient-validation';
it('refuse une rue sans numéro même avec un nom numérique', () => {
  expect(hasStreetNumber('Rue du 11 Novembre')).toBe(false);
  expect(patientAddressError({adresse:'Rue de Bruxelles',cp:'1860',commune:'Meise'})).not.toBeNull();
});
it('accepte une adresse avec numéro et suffixe', () => {
  expect(patientAddressError({adresse:'Rue de Bruxelles 12A',cp:'1860',commune:'Meise'})).toBeNull();
  expect(hasStreetNumber('Rue de Bruxelles 12 boîte 3')).toBe(true);
});
it('exige code postal et commune pour une fiche', () => {
  expect(patientAddressError({adresse:'Rue de Bruxelles 12',cp:'',commune:'Meise'})).not.toBeNull();
  expect(patientAddressError({adresse:'Rue de Bruxelles 12',cp:'1860',commune:''})).not.toBeNull();
});
it('crée une fiche Doctoranytime à compléter même sans adresse, sans relâcher les autres fiches', () => {
  const missing = { adresse:'', cp:'', commune:'' };
  expect(patientAddressSaveError({ ...missing, ficheACompleter:true, source:{ kind:'doctoranytime', messageId:'mail-1', rdv:'2026-12-22T09:00', motif:'' } })).toBeNull();
  expect(patientAddressSaveError({ ...missing, ficheACompleter:true })).not.toBeNull();
  expect(patientAddressSaveError({ ...missing, source:{ kind:'doctoranytime', messageId:'mail-1', rdv:'2026-12-22T09:00', motif:'' } })).not.toBeNull();
});
it('réserve la suppression à la vue Admin', () => {
  expect(canDeletePatient(false)).toBe(false);
  expect(canDeletePatient(true)).toBe(true);
});

it('conserve une visite domicile même si son adresse ne contient pas encore de commune',()=>{
  expect(knownPatientLocation('domicile')).toBe('domicile');
  expect(knownPatientLocation('cabinet')).toBe('cabinet');
});