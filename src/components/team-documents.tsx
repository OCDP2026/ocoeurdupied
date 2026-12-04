import { useEffect, useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { Download, FileText, FolderHeart, Mail, MessageCircle, Search, Printer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { archiveAllDocumentsToDrive, listAllPatientDocuments, sendPatientDocumentEmail, getPatientDocumentLink } from '@/lib/patient-documents.functions';
import { filterDocuments, type DocumentRow } from '@/lib/document-search';
import { whatsappNumber, whatsappDocumentUrl } from '@/lib/document-policy';
import { downloadTeamBlob } from '@/lib/team-exports';
import { printPatientDocument } from '@/lib/print-patient-document';

const day = (s: string) => s ? new Date(s.length === 10 ? `${s}T12:00:00Z` : s).toLocaleDateString('fr-BE', { timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
const euros = (c: number) => (c / 100).toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' });
const methods: Record<string, string> = { cash: 'Espèces', payconiq: 'Payconiq', transfer: 'Virement', invoice: 'À payer (facture)' };

export function TeamDocuments({ admin,selectedName }: { admin: boolean;selectedName?:string|undefined }) {
  const list = useServerFn(listAllPatientDocuments), mail = useServerFn(sendPatientDocumentEmail), archiveAll = useServerFn(archiveAllDocumentsToDrive), link = useServerFn(getPatientDocumentLink);
  const [rows, setRows] = useState<DocumentRow[] | null>(null);
  const [query, setQuery] = useState(''); const [kind, setKind] = useState<'all' | 'invoice' | 'receipt'>('all');
  const [message, setMessage] = useState(''); const [busy, setBusy] = useState('');
  useEffect(() => { void list().then(setRows).catch(() => { setRows([]); setMessage('Les factures ne peuvent pas être chargées. Reconnectez-vous.'); }); }, [list]);
  const shown = useMemo(() => filterDocuments((rows ?? []).filter(r=>!selectedName||r.practitioner.toLowerCase()===selectedName.toLowerCase()), query, kind), [rows, query, kind,selectedName]);
  async function run(id: string, fn: () => Promise<string>) { setBusy(id); setMessage(''); try { setMessage(await fn()); } catch (e) { setMessage(e instanceof Error ? e.message : 'Action interrompue.'); } finally { setBusy(''); } }
  async function download(r: DocumentRow) { if (!r.storagePath) throw new Error('PDF pas encore archivé.'); const { data, error } = await supabase.storage.from('patient-documents').download(r.storagePath); if (error || !data) throw new Error('Téléchargement refusé.'); downloadTeamBlob(data, `${r.number}.pdf`); }
  return <section className="grid gap-4" aria-labelledby="documents-title">
    <div className="flex flex-wrap items-end justify-between gap-3"><h2 id="documents-title" className="text-xl font-semibold">Factures & reçus{selectedName?` · ${selectedName}`:' de tous les patients'}</h2>
      {admin && <Button variant="medicalOutline" disabled={!!busy} onClick={() => void run('drive', async () => { const r = await archiveAll(); return `${r.copied} document(s) rangé(s) dans les dossiers patients du Drive${r.failed ? ` · ${r.failed} à réessayer` : ''}.`; })}><FolderHeart />Ranger tout dans le Drive</Button>}</div>
    <div className="billing-search">
      <Search className="billing-search-icon" aria-hidden />
      <Input type="search" inputMode="search" aria-label="Rechercher une facture" placeholder="Nom de famille (premières lettres) ou date de naissance" value={query} onChange={e => setQuery(e.target.value)} autoFocus />
    </div>
    <div className="flex flex-wrap gap-2" aria-label="Type de document">{([['all', 'Tout'], ['invoice', 'Factures'], ['receipt', 'Reçus']] as const).map(([k, l]) => <Button key={k} size="sm" variant={kind === k ? 'medical' : 'medicalOutline'} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</Button>)}</div>
    {message && <p role="status" className="billing-message">{message}</p>}
    {rows === null ? <p>Chargement des factures…</p> : <p className="text-sm text-muted-foreground">{shown.length} document(s){query ? ` pour « ${query} »` : ''}</p>}
    <ul className="billing-documents">{shown.map(r => <li key={r.id} className="billing-document">
      <div className="billing-document-head"><span className={`billing-kind billing-kind-${r.kind}`}><FileText className="size-4" />{r.kind === 'invoice' ? 'Facture' : 'Reçu'}</span><span className="text-sm text-muted-foreground">{r.number}</span></div>
      <div className="billing-document-summary"><p className="billing-document-name">{r.lastName.toUpperCase()} {r.firstName}</p><span>{day(r.careDate)} · {r.practitioner}</span><strong>{euros(r.totalCents)}</strong></div>
      <details className="billing-document-details"><summary>Détails et actions</summary>
      <dl className="billing-document-facts"><div><dt>Naissance</dt><dd>{day(r.birthDate)}</dd></div><div><dt>Soin</dt><dd>{day(r.careDate)}</dd></div><div><dt>Praticienne</dt><dd>{r.practitioner || '—'}</dd></div><div><dt>Montant</dt><dd><strong>{euros(r.totalCents)}</strong></dd></div><div><dt>Paiement</dt><dd>{methods[r.paymentMethod] ?? r.paymentMethod}</dd></div></dl>
      <div className="billing-document-actions">
        <Button variant="medical" size="sm" disabled={!!busy} onClick={() => void run(r.id, async () => { await download(r); return `${r.number} téléchargé.`; })}><Download />PDF</Button>
        <Button variant="medicalOutline" size="sm" disabled={!!busy || !r.storagePath} onClick={() => void run(r.id, async () => { await printPatientDocument(r.storagePath); return 'PDF ouvert pour impression. Sur GSM, l’action Imprimer est aussi disponible dans le menu de partage du PDF.'; })}><Printer />{r.kind === 'invoice' ? 'Imprimer la facture' : 'Imprimer le reçu'}</Button>
        <Button variant="medicalOutline" size="sm" disabled={!!busy || !r.email} onClick={() => void run(r.id, async () => { await mail({ data: { id: r.id, requestId: crypto.randomUUID() } }); return `E-mail envoyé à ${r.email} (lien sans expiration).`; })}><Mail />E-mail</Button>
        <Button variant="medicalOutline" size="sm" disabled={!!busy || !r.phone} onClick={() => { const n = whatsappNumber(r.phone); if (!/^\d{8,15}$/.test(n)) { setMessage('Numéro WhatsApp non valide.'); return; } const popup = window.open('about:blank', '_blank'); if (popup) popup.opener = null; void run(r.id, async () => { try { const { url } = await link({ data: { id: r.id } }); const wa = whatsappDocumentUrl(n, r.kind === 'invoice' ? 'facture' : 'reçu', r.number, url); if (popup) popup.location.href = wa; else window.location.href = wa; return 'WhatsApp est ouvert avec le message et le lien du document : appuyez sur « Envoyer ».'; } catch (e) { popup?.close(); throw e; } }); }}><MessageCircle />WhatsApp</Button>
        <Button variant="ghost" size="sm" asChild><Link to="/anamnese/$bookingId" params={{ bookingId: r.bookingId }}>Dossier</Link></Button>
      </div></details>
    </li>)}</ul>
    {rows && !shown.length && <p>Aucune facture ni reçu ne correspond.</p>}
  </section>;
}
