import { describe, expect, it } from 'vitest';
import { matchesPatientText } from './patient-text-search';
describe('matchesPatientText', () => {
  it('finds "Lulu Sissi" in "LULULU Sissi"', () => expect(matchesPatientText('LULULU Sissi', 'Lulu Sissi')).toBe(true));
  it('accepts reversed order', () => expect(matchesPatientText('Sissi Lululu', 'lululu sissi')).toBe(true));
  it('rejects another patient', () => expect(matchesPatientText('ANJOS Tiago', 'Lulu Sissi')).toBe(false));
});
