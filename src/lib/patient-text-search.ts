const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Every word typed must appear somewhere (any order, partial words allowed). */
export function matchesPatientText(text: string, query: string): boolean {
  const hay = fold(text);
  return fold(query).split(/\s+/).filter(Boolean).every(word => hay.includes(word));
}
