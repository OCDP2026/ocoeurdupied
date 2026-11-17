import { migratePatient, newPatient, newVisit, type Patient } from './anamnesis/model';

export function normalizedIdentity(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
export function legacyBirthDate(value: string) {
  const iso = value.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return iso[0];
  const local = value.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/);
  const day=local?.[1],month=local?.[2],rawYear=local?.[3];
  if (!day||!month||!rawYear) return '';
  const year = rawYear.length === 2 ? `${Number(rawYear) > 26 ? '19' : '20'}${rawYear}` : rawYear;
  return `${year}-${month.padStart(2,'0')}-${day.padStart(2,'0')}`;
}
export function legacyFolderMatches(name: string, patient: {nom?:string;prenom?:string;naissance?:string}) {
  const date = legacyBirthDate(name);
  if (date && date !== patient.naissance) return false;
  const withoutDate = name.replace(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})\b/g, '');
  const identity = normalizedIdentity(withoutDate);
  const last = normalizedIdentity(patient.nom ?? ''), first = normalizedIdentity(patient.prenom ?? '');
  return Boolean(last && first && (identity === `${last} ${first}` || identity === `${first} ${last}`));
}
type Element = { paragraph?: {elements?: {textRun?: {content?:string}}[]}; table?: {tableRows?: {tableCells?: {content?:Element[]}[]}[]}; sectionBreak?:unknown };
export function documentText(elements: Element[]): string {
  return elements.map(e => e.paragraph ? (e.paragraph.elements ?? []).map(r=>r.textRun?.content ?? '').join('') : e.table ? (e.table.tableRows ?? []).map(r=>(r.tableCells ?? []).map(c=>documentText(c.content ?? []).trim()).join(' | ')).join('\n')+'\n' : '').join('');
}
export function importLegacyDocument(text: string, current: Patient, documentId: string): Patient {
  const id = `drive-${documentId}`;
  if (current.visits.some(v=>v.id === id)) return current;
  // Keep the complete original text, including unmapped fields, rather than guessing clinical meaning.
  const visit = {...newVisit(),id,date:'',anamnese:text,notes:'Anamnèse antérieure — dates et informations conservées dans le texte original.'};
  const base = migratePatient({...newPatient(),...current});
  return {...base,visits:[...base.visits,visit],docs:[...(base.docs ?? []),{id:documentId,name:'Anamnèse antérieure',link:`https://docs.google.com/document/d/${documentId}/edit`}]};
}