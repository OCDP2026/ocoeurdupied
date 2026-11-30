import { describe, expect, it } from 'vitest';
import { formatUserErrorMessage, normalizeIsoDatetime, parsePrefillAddress } from './user-error-message';

describe('normalizeIsoDatetime', () => {
  it('accepte les dates ISO avec fuseau +00:00, +01:00 ou espace PostgreSQL', () => {
    expect(normalizeIsoDatetime('2026-11-28T08:00:00+00:00')).toBe('2026-11-28T08:00:00.000Z');
    expect(normalizeIsoDatetime('2026-11-28T09:00:00+01:00')).toBe('2026-11-28T08:00:00.000Z');
    expect(normalizeIsoDatetime('2026-11-28 08:00:00+00')).toBe('2026-11-28T08:00:00.000Z');
    expect(normalizeIsoDatetime('2026-11-28T08:00:00Z')).toBe('2026-11-28T08:00:00.000Z');
  });

  it('retourne null pour une valeur vide ou invalide', () => {
    expect(normalizeIsoDatetime('')).toBeNull();
    expect(normalizeIsoDatetime('pas-une-date')).toBeNull();
  });
});

describe('formatUserErrorMessage', () => {
  it('remplace un tableau JSON Zod sur starts par un message français lisible', () => {
    const raw = '[{"code":"invalid_string","validation":"datetime","message":"Invalid datetime","path":["starts"]}]';
    const msg = formatUserErrorMessage(new Error(raw));
    expect(msg).not.toContain('[{');
    expect(msg).not.toContain('invalid_string');
    expect(msg).toMatch(/date et l’heure/i);
  });

  it('conserve un message métier déjà clair en français', () => {
    expect(formatUserErrorMessage(new Error('Ce créneau est déjà réservé.'))).toBe('Ce créneau est déjà réservé.');
  });
});

describe('parsePrefillAddress', () => {
  it('pré-remplit l’adresse du rendez-vous du jour à domicile', () => {
    expect(
      parsePrefillAddress({
        bookingAddress: "Square de l'Aviation 28, 1070 Anderlecht",
        bookingLocation: 'domicile',
      }),
    ).toEqual({
      street: "Square de l'Aviation 28",
      postalCode: '1070',
      city: 'Anderlecht',
      fullAddress: "Square de l'Aviation 28, 1070 Anderlecht",
    });
  });

  it('pré-remplit l’adresse du cabinet si le rendez-vous du jour est au cabinet sans rue encodée', () => {
    expect(
      parsePrefillAddress({
        bookingAddress: '1860 Meise',
        bookingLocation: 'cabinet',
        street: '',
        postalCode: '1860',
        city: 'Meise',
      }),
    ).toEqual({
      street: 'Eeuwfeestlaan 6',
      postalCode: '1860',
      city: 'Meise',
      fullAddress: 'Eeuwfeestlaan 6, 1860 Meise',
    });
  });

  it('conserve l’adresse habituelle du patient quand elle est renseignée', () => {
    expect(
      parsePrefillAddress({
        bookingAddress: '1860 Meise',
        bookingLocation: 'cabinet',
        street: 'Rue de la Station 12',
        postalCode: '1860',
        city: 'Meise',
      }),
    ).toEqual({
      street: 'Rue de la Station 12',
      postalCode: '1860',
      city: 'Meise',
      fullAddress: 'Rue de la Station 12, 1860 Meise',
    });
  });
});