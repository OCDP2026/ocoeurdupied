import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { requestMyAppointments, confirmMyAppointments } from '@/lib/patient-appointments.functions';
import { pageMeta } from '@/lib/site-content';
const TITLE = 'Mes rendez-vous — Ô Cœur du Pied';
const DESC = 'Recevez par e-mail la liste de vos prochains rendez-vous : date, heure, praticienne et adresse.';
export const Route = createFileRoute('/mes-rendez-vous')({
  staticData: { sitemap: false },
  head: () => ({ ...pageMeta(TITLE, DESC, undefined, '/mes-rendez-vous'), meta: [...pageMeta(TITLE, DESC).meta, { name: 'robots', content: 'noindex' }] }),
  component: MyAppointments,
});
function MyAppointments() {
  const request = useServerFn(requestMyAppointments);
  const confirm = useServerFn(confirmMyAppointments);
  const [requested, setRequested] = useState(false); const [code, setCode] = useState('');
  const [email, setEmail] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [error, setError] = useState('');
  async function submit(e: React.FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { if (requested) { await confirm({ data: { token: code.trim() } }); setDone(true); } else { await request({ data: { email } }); setRequested(true); } } catch { setError(requested ? 'Code invalide, expiré ou déjà utilisé. Demandez un nouveau code.' : 'Adresse e-mail invalide. Vérifiez-la puis réessayez.'); } finally { setBusy(false); } }
  return <main className="page-section"><div className="container-narrow" style={{ maxWidth: 560, margin: '0 auto', padding: '2rem 1rem' }}>
    <h1>Mes rendez-vous</h1>
    <p>Indiquez l’adresse e-mail utilisée lors de votre réservation. Confirmez ensuite votre demande avec le code reçu dans votre boîte e-mail. La liste de vos rendez-vous sera envoyée uniquement à cette adresse.</p>
    {done ? <p role="status"><strong>C’est envoyé.</strong> Si des rendez-vous sont liés à cette adresse, vous les recevrez dans quelques minutes. Pensez à regarder vos courriers indésirables. Besoin d’aide : <a href="tel:+32476794309">0476 79 43 09</a>.</p> :
      <form onSubmit={submit} style={{ display: 'grid', gap: '1rem' }}>
        {requested ? <><p>Un code valable quinze minutes vous a été envoyé. Copiez-le ci-dessous.</p><label>Code reçu par e-mail<input required maxLength={64} value={code} onChange={e => setCode(e.target.value)} autoComplete="one-time-code" /></label></> : <label>Adresse e-mail<input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>}
        {error && <p role="alert">{error}</p>}
        <Button variant="medical" type="submit" disabled={busy}>{busy ? 'Envoi…' : requested ? 'Confirmer et recevoir mes rendez-vous' : 'Recevoir un code de confirmation'}</Button>
        {requested && <Button variant="medicalOutline" type="button" disabled={busy} onClick={() => { setRequested(false); setCode(''); setError(''); }}>Demander un nouveau code</Button>}
      </form>}
  </div></main>;
}
