import { describe, expect, it } from 'vitest';
import { localitiesForSearch } from './postal-codes';

describe('Recherche des disponibilités par localité', () => {
  it('retrouve Meise avec le code postal 1860', () => {
    expect(localitiesForSearch('1860')).toContainEqual({ code: '1860', city: 'Meise' });
  });
  it('retrouve le code postal de Meise par sa commune', () => {
    expect(localitiesForSearch('Meise')).toContainEqual({ code: '1860', city: 'Meise' });
  });
});