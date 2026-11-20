// Opaque proofs are generated server-side; only their hashes are persisted.
export function newPrivateProof(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
}
export async function privateProofHash(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
export function proofIsCurrent(expiresAt: string, now = Date.now()): boolean {
  return Date.parse(expiresAt) > now;
}