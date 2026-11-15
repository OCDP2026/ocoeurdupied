import { hashToken } from './booking-management.functions';
const PUBLIC_ORIGIN = 'https://ocoeurdupied.be';
export async function financialDownloadLink(documentId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32))).map(v => v.toString(16).padStart(2, '0')).join('');
  const saved = await supabaseAdmin.from('patient_document_links').insert({ token_hash: await hashToken(token), document_id: documentId });
  if (saved.error) throw new Error('Lien personnel indisponible.');
  return `${PUBLIC_ORIGIN}/documents/telecharger?cle=${token}`;
}