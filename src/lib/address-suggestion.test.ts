import { it, expect } from 'vitest';
import { retainHouseNumber } from './address-suggestion';
it('conserve le numéro saisi quand une suggestion ne contient que la rue', () => {
  expect(retainHouseNumber('Eeuwfeestlaan 6', 'Eeuwfeestlaan')).toBe('Eeuwfeestlaan 6');
  expect(retainHouseNumber('Rue du Test 12 boîte 3', 'Rue du Test')).toBe('Rue du Test 12 boîte 3');
});
it('respecte un numéro explicitement choisi et ne l’invente pas', () => {
  expect(retainHouseNumber('Eeuwfeestlaan 6', 'Eeuwfeestlaan 8')).toBe('Eeuwfeestlaan 8');
  expect(retainHouseNumber('Eeuwfeestlaan', 'Eeuwfeestlaan')).toBe('Eeuwfeestlaan');
});