// Recherche instantanée des factures et reçus : premières lettres du nom de famille ou date de naissance.
import { birthDateCandidates } from './appointment-search';

export type DocumentRow = {
  id: string; bookingId: string; number: string; kind: 'invoice' | 'receipt'; createdAt: string; storagePath: string | null;
  lastName: string; firstName: string; birthDate: string; practitioner: string; careDate: string;
  totalCents: number; paymentMethod: string; email: string; phone: string;
};

const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Partial birth dates are accepted while typing: "13/10", "13/10/19", "1976". */
function birthDateMatches(birthDate: string, query: string): boolean {
  const exact = birthDateCandidates(query);
  if (exact.length) return exact.includes(birthDate);
  const [y, m, d] = birthDate.split('-');
  if (!y || !m || !d) return false;
  const q = query.trim().replace(/[.\-]/g, '/');
  if (/^\d{4}$/.test(q)) return q === y;
  const fr = `${d}/${m}/${y}`;
  const short = `${Number(d)}/${Number(m)}/${y}`;
  return fr.startsWith(q) || short.startsWith(q);
}

export function documentMatches(row: DocumentRow, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  if (/^[\d/.\-]+$/.test(q)) return birthDateMatches(row.birthDate, q);
  const text = fold(q);
  return fold(row.lastName).startsWith(text) || fold(`${row.lastName} ${row.firstName}`).startsWith(text) || fold(row.number).includes(text);
}

export function filterDocuments(rows: DocumentRow[], query: string, kind: 'all' | 'invoice' | 'receipt' = 'all') {
  return rows.filter(r => (kind === 'all' || r.kind === kind) && documentMatches(r, query));
}
