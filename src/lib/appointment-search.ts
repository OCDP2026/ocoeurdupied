// Recherche d'un rendez-vous ou d'un patient dans l'agenda de l'équipe.
// Accepte un nom, un prénom ou une date de naissance (12/03/1965, 12-03-1965 ou 1965-03-12).

export function birthDateCandidates(query: string): string[] {
  const q = query.trim();
  const fr = q.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (fr) return [`${fr[3]}-${(fr[2] ?? '').padStart(2, '0')}-${(fr[1] ?? '').padStart(2, '0')}`];
  if (/^\d{4}-\d{2}-\d{2}$/.test(q)) return [q];
  return [];
}

export function nameSearchText(query: string): string {
  // Retire les caractères spéciaux de filtre pour éviter toute injection dans la requête.
  return query.trim().replace(/[%_,()."\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function isBirthDateQuery(query: string): boolean {
  return birthDateCandidates(query).length > 0;
}

export function patientMatchesSearch(last: string, first: string, birth: string, query: string): boolean {
  const normalized = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/['’]/g, ' ').trim();
  const dates = birthDateCandidates(query);
  if (dates.length) return dates.includes(birth);
  const name = normalized(`${last} ${first}`);
  return normalized(nameSearchText(query)).split(/\s+/).every(term => name.includes(term));
}
