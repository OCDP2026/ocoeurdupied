import { describe, expect, it } from 'vitest';
import { patientAge } from './visit-details';
describe('Âge du patient', () => {
  it('Anne née le 19 juin 1961 a 65 ans le 19 novembre 2026', () => {
    expect(patientAge('1961-06-19', new Date('2026-11-19T21:04:00Z'))).toBe(65);
  });
  it('attend le jour anniversaire pour ajouter un an', () => {
    expect(patientAge('1961-06-19', new Date('2026-06-18T12:00:00Z'))).toBe(64);
    expect(patientAge('1961-06-19', new Date('2026-06-19T12:00:00Z'))).toBe(65);
  });
});