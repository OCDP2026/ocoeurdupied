import { beforeEach, describe, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { newPrivateProof, privateProofHash, proofIsCurrent } from './private-capabilities.server';
vi.stubGlobal('crypto', webcrypto);

const mocks = vi.hoisted(() => ({ cookie: '', result: {} as { data?: unknown; error?: unknown }, queries: [] as string[], send: vi.fn(), retrieve: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  const builder = { inputValidator: (_: unknown) => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock('@tanstack/react-start/server', () => ({ getCookie: () => mocks.cookie, setCookie: vi.fn(), getRequest: () => ({ url: 'https://ocoeurdupied.be' }) }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: (table: string) => {
  mocks.queries.push(table);
  const q = { insert: () => q, update: () => q, select: () => q, eq: () => q, is: () => q, gt: () => q, order: () => q, limit: () => q, or: () => q, maybeSingle: async () => mocks.result, then: (resolve: (v: unknown) => unknown) => resolve(mocks.result) };
  return q;
} } }));
vi.mock('./email-templates/send-email', () => ({ sendTemplateEmail: mocks.send }));
vi.mock('./stripe.server', () => ({ createStripeClient: () => ({ checkout: { sessions: { retrieve: mocks.retrieve } } }), getStripeErrorMessage: () => 'Erreur' }));
import { requestMyAppointments, confirmMyAppointments } from './patient-appointments.functions';
import { checkDepositTest } from './payment.functions';
// The mock exposes handlers directly, preserving the production handler bodies.
const request = requestMyAppointments as unknown as (arg: { data: { email: string } }) => Promise<unknown>;
const confirm = confirmMyAppointments as unknown as (arg: { data: { token: string } }) => Promise<unknown>;
const check = checkDepositTest as unknown as (arg: { data: { sessionId: string } }) => Promise<unknown>;
beforeEach(() => { mocks.cookie = ''; mocks.result = { data: null }; mocks.queries.length = 0; mocks.send.mockReset(); mocks.retrieve.mockReset(); });
describe('preuves privées', () => {
  it('génère des preuves aléatoires dont seul le hash est stocké', async () => {
    const token = newPrivateProof(); expect(token).toMatch(/^[a-f0-9]{64}$/); expect(newPrivateProof()).not.toBe(token);
    expect(await privateProofHash(token)).not.toBe(token); expect(await privateProofHash(token)).toBe(await privateProofHash(token));
  });
  it('refuse une preuve expirée ou invalide', () => {
    expect(proofIsCurrent('invalid')).toBe(false); expect(proofIsCurrent(new Date(1000).toISOString(), 1000)).toBe(false);
    expect(proofIsCurrent(new Date(1001).toISOString(), 1000)).toBe(true);
  });
  it('ne lit aucun rendez-vous avant confirmation e-mail', async () => {
    await request({ data: { email: 'test@example.invalid' } });
    expect(mocks.queries).toEqual(['patient_email_verifications']);
    expect(mocks.send.mock.calls[0]?.[0]).toBe('patient-appointments-verification');
  });
  it('ne lit aucun rendez-vous avec un code absent, expiré ou utilisé', async () => {
    await expect(confirm({ data: { token: 'a'.repeat(64) } })).rejects.toThrow('Code invalide');
    expect(mocks.queries).toEqual(['patient_email_verifications']); expect(mocks.send).not.toHaveBeenCalled();
  });
  it('ne consulte pas Stripe sans preuve navigateur', async () => {
    expect(await check({ data: { sessionId: 'cs_test_unknown' } })).toHaveProperty('error');
    expect(mocks.queries).toEqual([]); expect(mocks.retrieve).not.toHaveBeenCalled();
  });
  it('refuse une preuve navigateur inconnue ou expirée avant Stripe', async () => {
    mocks.cookie = 'a'.repeat(64); await check({ data: { sessionId: 'cs_test_unknown' } });
    mocks.result = { data: { expires_at: new Date(0).toISOString() } }; await check({ data: { sessionId: 'cs_test_unknown' } });
    expect(mocks.retrieve).not.toHaveBeenCalled();
  });
  it('consulte Stripe uniquement avec une preuve liée et valide', async () => {
    mocks.cookie = 'a'.repeat(64); mocks.result = { data: { expires_at: new Date(Date.now() + 60000).toISOString() } };
    mocks.retrieve.mockResolvedValue({ payment_status: 'paid', amount_total: 2000, metadata: { purpose: 'deposit_test' } });
    expect(await check({ data: { sessionId: 'cs_test_allowed' } })).toEqual({ paid: true });
    expect(mocks.retrieve).toHaveBeenCalledWith('cs_test_allowed');
  });
});