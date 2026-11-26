import { describe, expect, it } from 'vitest';
import { assertPractitionerChange, assertVisitPractitionerChanges } from './practitioner-assignment';

describe('Affectation réservée à Admin', () => {
  it('Admin peut attribuer à Sophie une prise en charge prévue chez Lucie', () => {
    expect(() => assertPractitionerChange(true, 'Lucie', 'Sophie')).not.toThrow();
  });
  it('une praticienne ne peut pas réattribuer un patient ou un rendez-vous', () => {
    expect(() => assertPractitionerChange(false, 'Lucie', 'Sophie')).toThrow('réservé à Admin');
  });
  it('une praticienne ne peut pas changer la prise en charge d’une date existante', () => {
    expect(() => assertVisitPractitionerChanges(false, [{ id: '26-11', praticienne: 'Lucie' }], [{ id: '26-11', praticienne: 'Sophie' }])).toThrow('réservé à Admin');
  });
  it('Admin peut corriger une seule date sans modifier les autres', () => {
    expect(() => assertVisitPractitionerChanges(true, [{ id: '26-11', praticienne: 'Lucie' }], [{ id: '26-11', praticienne: 'Sophie' }])).not.toThrow();
  });
});