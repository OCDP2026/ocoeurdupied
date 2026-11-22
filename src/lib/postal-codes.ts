import postcodes from "@/data/belgian-postcodes.json";

// Source: rubenv/belgium-zipcodes, MIT. Manual correction remains available.
export function citiesForPostalCode(code: string): string[] {
  return (postcodes as Record<string, string[]>)[code] ?? [];
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
export function localitiesForSearch(query: string): { code: string; city: string }[] {
  const text = normalize(query);
  if (text.length < 2) return [];
  return Object.entries(postcodes).flatMap(([code, cities]) => cities
    .filter(city => code.startsWith(text) || normalize(city).includes(text))
    .map(city => ({ code, city }))).slice(0, 30);
}