export function patientIdentityKey(last: string, first: string, birth: string) {
  return [last, first].map(s => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr-BE')).concat(birth).join('|');
}