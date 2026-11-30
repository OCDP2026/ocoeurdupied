import { it, expect } from 'vitest';
import { retainHouseNumber } from './address-suggestion';
it('conserve le numéro saisi quand une suggestion ne contient que la rue', () => {
  expect(retainHouseNumber('Eeuwfeestlaan 6', 'Eeuwfeestlaan')).toBe('Eeuwfeestlaan 6');
  expect(retainHouseNumber('Rue du Test 12 boîte 3', 'Rue du Test')).toBe('Rue du Test 12 boîte 3');
});
it('respecte un numéro explicitement choisi et ne l’invente pas', () => {
  expect(retainHouseNumber('Eeuwfeestlaan 6', 'Eeuwfeestlaan 8')).toBe('Eeuwfeestlaan 8');
  expect(retainHouseNumber('Eeuwfeestlaan', 'Eeuwfeestlaan')).toBe('Eeuwfeestlaan');
});import { parseRegionalSuggestion, matchingPresets } from './address-suggestion';
it('lit une suggestion régionale complète ou limitée à la rue', () => {
  expect(parseRegionalSuggestion('Brusselsesteenweg 12, 1860 Meise')).toEqual({ street: 'Brusselsesteenweg 12', postalCode: '1860', city: 'Meise' });
  expect(parseRegionalSuggestion('Luchtvaartsquare, Anderlecht')).toEqual({ street: 'Luchtvaartsquare', postalCode: '', city: 'Anderlecht' });
});
it('propose les adresses déjà connues dès les premières lettres, sans accents ni doublons', () => {
  const known = [{ street: 'Rue de l’Église 4', postalCode: '1780', city: 'Wemmel' }, { street: 'Rue de l’Église 4', postalCode: '1780', city: 'Wemmel' }, { street: 'Kerkstraat 3', postalCode: '1860', city: 'Meise' }];
  expect(matchingPresets(known, 'egl')).toEqual([known[0]]);
  expect(matchingPresets(known, '')).toHaveLength(2);
  expect(matchingPresets(known, 'gent')).toEqual([]);
});
