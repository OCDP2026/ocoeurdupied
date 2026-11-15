import { describe, expect, it } from 'vitest';
import { filterDocuments, type DocumentRow } from './document-search';
const base: DocumentRow = { id: '1', bookingId: 'b', number: 'F-2026-0001', kind: 'invoice', createdAt: '2026-11-15T10:00:00Z', storagePath: 'x', lastName: 'Dupont', firstName: 'Élise', birthDate: '1976-10-13', practitioner: 'Lucie', careDate: '2026-11-15', totalCents: 5000, paymentMethod: 'invoice', email: '', phone: '' };
const rows = [base, { ...base, id: '2', lastName: 'Éloy', firstName: 'Marc', birthDate: '1950-01-02', kind: 'receipt' as const }];
describe('recherche des factures', () => {
  it('trouve par les premières lettres du nom de famille', () => expect(filterDocuments(rows, 'du').map(r => r.id)).toEqual(['1']));
  it('ignore les accents', () => expect(filterDocuments(rows, 'elo').map(r => r.id)).toEqual(['2']));
  it('ne cherche pas au milieu du nom', () => expect(filterDocuments(rows, 'pont')).toEqual([]));
  it('trouve par date de naissance complète', () => expect(filterDocuments(rows, '13/10/1976').map(r => r.id)).toEqual(['1']));
  it('trouve par début de date de naissance', () => expect(filterDocuments(rows, '02/01').map(r => r.id)).toEqual(['2']));
  it('sans recherche, montre tout le monde', () => expect(filterDocuments(rows, '')).toHaveLength(2));
  it('filtre factures ou reçus', () => expect(filterDocuments(rows, '', 'receipt').map(r => r.id)).toEqual(['2']));
});
