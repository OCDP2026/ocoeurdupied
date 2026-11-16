import { describe, it, expect } from 'vitest';
import { composeReason } from './change-reasons';
describe('composeReason', () => {
  it('uses the preset as is', () => expect(composeReason('Maladie', 'x')).toBe('Maladie'));
  it('requires details for Autre', () => expect(composeReason('Autre', '  ')).toBe(''));
  it('prefixes typed details for Autre', () => expect(composeReason('Autre', 'Voiture en panne')).toBe('Autre : Voiture en panne'));
});
