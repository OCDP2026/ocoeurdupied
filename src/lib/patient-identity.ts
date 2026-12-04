const IDENTITY_PREFIXES = new Set(['ok', 'med', 'dr', 'mr', 'mme', 'mad', 'p', 'ch', 'h']);
const FAKE_BIRTH_DATES = new Set(['', '1900-01-01', '01/01/1900', '01.01.00', '00.00.0000']);

export function realBirthDate(value: string | null | undefined): string {
  const birth = (value ?? '').trim().slice(0, 10);
  return FAKE_BIRTH_DATES.has(birth) ? '' : birth;
}

export function normalizeIdentityTokens(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .map(word => word.trim())
    .filter(word => word.length > 0 && !IDENTITY_PREFIXES.has(word))
    .sort();
}

export function patientIdentityKey(last: string, first: string, birth: string) {
  return `${normalizeIdentityTokens(`${last} ${first}`).join(' ')}|${realBirthDate(birth)}`;
}

function sameWordSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((word, index) => word === b[index]);
}

function nearWord(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4) return false;
  if (a.startsWith(b) || b.startsWith(a)) return true;
  if (Math.abs(a.length - b.length) > 2) return false;
  let differences = 0;
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (a[i] === b[j]) { i += 1; j += 1; continue; }
    differences += 1;
    if (differences > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else { i += 1; j += 1; }
  }
  return true;
}

export function samePatientIdentity(
  a: { last_name?: string | null | undefined; first_name?: string | null | undefined; birth_date?: string | null | undefined },
  b: { last_name?: string | null | undefined; first_name?: string | null | undefined; birth_date?: string | null | undefined },
): boolean {
  const leftBirth = realBirthDate(a.birth_date);
  const rightBirth = realBirthDate(b.birth_date);
  if (leftBirth && rightBirth && leftBirth !== rightBirth) return false;
  const left = normalizeIdentityTokens(`${a.last_name ?? ''} ${a.first_name ?? ''}`);
  const right = normalizeIdentityTokens(`${b.last_name ?? ''} ${b.first_name ?? ''}`);
  if (!left.length || !right.length) return false;
  if (sameWordSet(left, right)) return true;
  const useful = (words: string[]) => words.filter(word => word.length > 1);
  const leftUseful = useful(left);
  const rightUseful = useful(right);
  if (!leftUseful.length || !rightUseful.length) return false;
  const joinedParticles = (row: { last_name?: string | null | undefined; first_name?: string | null | undefined }) => {
    const text = `${row.last_name ?? ''} ${row.first_name ?? ''}`.replace(/\b(van|von|de|du)\s+(\w+)/gi, '$1$2');
    return normalizeIdentityTokens(text).filter(word => word.length > 1).join('');
  };
  const leftCompact = joinedParticles(a);
  const rightCompact = joinedParticles(b);
  if (Math.min(leftCompact.length, rightCompact.length) >= 8 && nearWord(leftCompact, rightCompact)) return true;
  const shorter = leftUseful.length <= rightUseful.length ? leftUseful : rightUseful;
  const longer = leftUseful.length <= rightUseful.length ? rightUseful : leftUseful;
  if (longer.length - shorter.length > 1) return false;
  const unmatched = [...longer];
  for (const word of shorter) {
    const index = unmatched.findIndex(candidate => nearWord(word, candidate));
    if (index < 0) return false;
    unmatched.splice(index, 1);
  }
  return unmatched.every(word => word.length <= 2);
}
