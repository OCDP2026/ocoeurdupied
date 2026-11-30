import { hasStreetNumber } from './team-patient-validation';

/** Street-level suggestions must not erase a house number already entered. */
export function retainHouseNumber(entered: string, suggested: string) {
  if (hasStreetNumber(suggested) || !hasStreetNumber(entered)) return suggested;
  const number = entered.match(/(?:^|\s)(\d+[a-z]?(?:\s*[-/]\s*\d+[a-z]?)?(?:\s+(?:boîte|boite|bus|bte)\s*[a-z0-9]+)?)\s*$/i)?.[1];
  return number ? `${suggested.trim()} ${number}` : suggested;
}
export type AddressSuggestion = { street: string; postalCode: string; city: string };

/** Reads a Flemish/Brussels geolocation suggestion such as « Brusselsesteenweg 12, 1860 Meise ». */
export function parseRegionalSuggestion(text: string): AddressSuggestion | null {
  const [streetPart = '', placePart = ''] = text.split(/,\s*/, 2);
  const street = streetPart.trim();
  if (!street) return null;
  const place = placePart.trim().match(/^(\d{4})\s+(.+)$/);
  return place ? { street, postalCode: place[1] ?? '', city: (place[2] ?? '').trim() } : { street, postalCode: '', city: placePart.trim() };
}

const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Saved patient or booking addresses matching what was typed (all of them while the field is empty). */
export function matchingPresets(presets: AddressSuggestion[], typed: string): AddressSuggestion[] {
  const words = fold(typed).split(/[\s,]+/).filter(Boolean);
  const seen = new Set<string>();
  return presets.filter(p => {
    if (!p.street.trim()) return false;
    const key = fold(`${p.street}|${p.postalCode}`);
    if (seen.has(key)) return false;
    seen.add(key);
    const hay = fold(`${p.street} ${p.postalCode} ${p.city}`);
    return words.every(w => hay.includes(w));
  });
}
