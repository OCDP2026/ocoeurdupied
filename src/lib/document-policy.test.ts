import { describe, expect, it } from 'vitest';
import { DOCUMENT_PAYMENT_TERMS, FINANCIAL_LINK_EXPIRES_AUTOMATICALLY, whatsappNumber, dailyArchiveKey } from './document-policy';
describe('Documents patients', () => {
  it('factures payables à réception', () => expect(DOCUMENT_PAYMENT_TERMS).toBe('À réception'));
  it('ne fait pas expirer automatiquement les factures',()=>expect(FINANCIAL_LINK_EXPIRES_AUTOMATICALLY).toBe(false));
  it('ouvre le numéro belge renseigné', () => expect(whatsappNumber('0476794309')).toBe('32476794309'));
  it('regroupe les modifications du même jour', () => expect(dailyArchiveKey('rdv', '2026-11-15')).toBe('rdv:2026-11-15'));
});