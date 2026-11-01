import postcodes from "@/data/belgian-postcodes.json";

// Source: rubenv/belgium-zipcodes, MIT. Manual correction remains available.
export function citiesForPostalCode(code: string): string[] {
  return (postcodes as Record<string, string[]>)[code] ?? [];
}