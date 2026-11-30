import { describe, expect, it } from 'vitest';
import { assertPractitionerChange, assertVisitPractitionerChanges, canReassignPractitioner } from './practitioner-assignment';

describe('Réattribution de praticienne (Admin et praticienne concernée)', () => {
  it('Admin peut réattribuer le rendez-vous de Peggy vers Sophie', () => {
    expect(canReassignPractitioner(true, 'Sophie', 'Peggy')).toBe(true);
    expect(() => assertPractitionerChange(true, 'Peggy', 'Sophie')).not.toThrow();
  });
  it('Admin peut réattribuer le rendez-vous de Peggy vers Lucie', () => {
    expect(canReassignPractitioner(true, 'Sophie', 'Peggy')).toBe(true);
    expect(() => assertPractitionerChange(true, 'Peggy', 'Lucie')).not.toThrow();
  });
  it('Admin peut attribuer à Sophie une prise en charge prévue chez Lucie', () => {
    expect(canReassignPractitioner(true, 'Sophie', 'Lucie')).toBe(true);
    expect(() => assertPractitionerChange(true, 'Lucie', 'Sophie')).not.toThrow();
  });
  it('une praticienne peut réattribuer son propre rendez-vous ou patient vers Peggy, Lucie ou Sophie', () => {
    expect(canReassignPractitioner(false, 'Lucie', 'Lucie')).toBe(true);
    expect(() => assertPractitionerChange(true, 'Lucie', 'Sophie')).not.toThrow();
    expect(() => assertPractitionerChange(true, 'Lucie', 'Peggy')).not.toThrow();
  });
  it('une praticienne ne peut pas réattribuer le rendez-vous d’une collègue', () => {
    expect(canReassignPractitioner(false, 'Lucie', 'Peggy')).toBe(false);
    expect(() => assertPractitionerChange(false, 'Peggy', 'Sophie')).toThrow('vos propres rendez-vous et fiches');
  });
  it('refuse une praticienne destinataire inconnue', () => {
    expect(() => assertPractitionerChange(true, 'Lucie', 'Inconnue')).toThrow('Praticienne destinataire invalide');
  });
  it('Admin ou la praticienne autorisée peut corriger une seule date sans modifier les autres', () => {
    expect(() => assertVisitPractitionerChanges(true, [{ id: '26-11', praticienne: 'Lucie' }], [{ id: '26-11', praticienne: 'Sophie' }])).not.toThrow();
    expect(() => assertVisitPractitionerChanges(false, [{ id: '26-11', praticienne: 'Peggy' }], [{ id: '26-11', praticienne: 'Sophie' }])).toThrow('vos propres rendez-vous et fiches');
  });
});