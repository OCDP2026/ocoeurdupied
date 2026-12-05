const CLINICAL_TERMS: Array<[RegExp, string]> = [
  [/\bhallux\s+valgus\b/gi, 'hallux valgus'],
  [/\bhyper\s*k[ée]ratose\b/gi, 'hyperkératose'],
  [/\bortho\s*plastie\b/gi, 'orthoplastie'],
  [/\bortho\s*nixie\b/gi, 'orthonixie'],
  [/\bon[yi]ch[eo]mycose\b/gi, 'onychomycose'],
  [/\bvo[ûu]te\s+plantaire\b/gi, 'voûte plantaire'],
  [/\bpied\s+gauche\b/gi, 'pied gauche'],
  [/\bpied\s+droit\b/gi, 'pied droit'],
];

export function normalizeClinicalDictation(value: string): string {
  return CLINICAL_TERMS.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), value).replace(/\s+/g, ' ').trim();
}

export function appendClinicalDictation(current: string, addition: string): string {
  const text = normalizeClinicalDictation(addition);
  if (!text) return current;
  return `${current.trim()}${current.trim() ? ' ' : ''}${text}`;
}
