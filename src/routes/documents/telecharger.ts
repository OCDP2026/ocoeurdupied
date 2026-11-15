import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/documents/telecharger')({ staticData: { sitemap: false }, head:()=>({meta:[{title:'Document personnel — Ô Cœur du Pied'},{name:'description',content:'Téléchargement personnel de votre document Ô Cœur du Pied.'},{property:'og:title',content:'Document personnel — Ô Cœur du Pied'},{property:'og:description',content:'Votre document personnel.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'},{name:'robots',content:'noindex'}]}), server: { handlers: { GET: async ({ request }) => {
  const token = new URL(request.url).searchParams.get('cle') ?? '';
  const { FINANCIAL_LINK_EXPIRES_AUTOMATICALLY } = await import('@/lib/document-policy');
  if(FINANCIAL_LINK_EXPIRES_AUTOMATICALLY) return new Response('Politique de téléchargement indisponible.',{status:503});
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  if (!/^[a-f0-9]{64}$/.test(token)) return new Response('Lien invalide.', { status: 403, headers });
  const { hashToken } = await import('@/lib/booking-management.functions');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const link = await supabaseAdmin.from('patient_document_links').select('document_id').eq('token_hash', await hashToken(token)).is('revoked_at', null).maybeSingle();
  if (link.error || !link.data) return new Response('Lien indisponible.', { status: 403, headers });
  const doc = await supabaseAdmin.from('patient_documents').select('storage_path,number').eq('id', link.data.document_id).single();
  if (doc.error || !doc.data?.storage_path) return new Response('Document indisponible.', { status: 404, headers });
  const file = await supabaseAdmin.storage.from('patient-documents').download(doc.data.storage_path);
  if (file.error || !file.data) return new Response('Téléchargement indisponible.', { status: 503, headers });
  return new Response(file.data, { headers: { ...headers, 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${doc.data.number.replace(/[^a-zA-Z0-9-]/g, '')}.pdf"` } });
} } } });