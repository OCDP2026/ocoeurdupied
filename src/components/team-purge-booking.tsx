import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from './ui/button';
import { ChangeReasonPicker } from './change-reason-picker';
import { PURGE_REASONS } from '@/lib/change-reasons';
import { purgeCancelledAppointment } from '@/lib/team-appointments.functions';
import { supabase } from '@/integrations/supabase/client';

/** Shown only to admins on a cancelled booking; the server re-checks the admin role. */
export function TeamPurgeBooking({ bookingId, onDone }: { bookingId: string; onDone: () => void }) {
  const purge = useServerFn(purgeCancelledAppointment);
  const [admin, setAdmin] = useState(false), [open, setOpen] = useState(false), [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  useEffect(() => { void supabase.auth.getUser().then(async ({ data }) => { if (!data.user) return; const r = await supabase.rpc('has_role', { _user_id: data.user.id, _role: 'admin' }); setAdmin(!!r.data); }); }, []);
  if (!admin) return null;
  async function run() {
    if (!window.confirm('Supprimer définitivement ce rendez-vous annulé de l’agenda ? L’anamnèse et les documents du patient sont conservés.')) return;
    setBusy(true); setMessage('');
    try { const r = await purge({ data: { bookingId, reason } }); setMessage(`Rendez-vous supprimé de l’agenda.${r.logged ? ' Une trace est rangée dans le Drive « Historique activité praticiennes ».' : ' La trace Drive n’a pas pu être créée ; elle reste dans l’historique de l’application.'}`); onDone(); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Suppression impossible.'); }
    finally { setBusy(false); }
  }
  return <div className="grid gap-2 border-t pt-3">
    {!open ? <Button variant="medicalOutline" type="button" onClick={() => setOpen(true)}>Supprimer de l’agenda (admin)</Button> : <>
      <ChangeReasonPicker label="Raison de la suppression" reasons={PURGE_REASONS} onChange={setReason} />
      <div className="flex flex-wrap gap-2"><Button variant="medical" type="button" disabled={busy || !reason} onClick={() => void run()}>Supprimer définitivement</Button><Button variant="medicalOutline" type="button" onClick={() => setOpen(false)}>Retour</Button></div>
    </>}
    {message && <p role="status">{message}</p>}
  </div>;
}
