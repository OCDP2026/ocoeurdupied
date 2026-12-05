import { expect, it } from 'vitest';
import { appendClinicalDictation, normalizeClinicalDictation } from './dictation';

it('conserve les termes professionnels de la dictée vocale', () => {
  expect(normalizeClinicalDictation('Hyper kératose sur le pied gauche, ortho plastie et onychomycose.')).toBe('hyperkératose sur le pied gauche, orthoplastie et onychomycose.');
});

it('ajoute la dictée au compte-rendu sans effacer le texte existant', () => {
  expect(appendClinicalDictation('Soin de base.', 'Hallux valgus au pied droit.')).toBe('Soin de base. hallux valgus au pied droit.');
  expect(appendClinicalDictation('Soin inchangé', '')).toBe('Soin inchangé');
});
