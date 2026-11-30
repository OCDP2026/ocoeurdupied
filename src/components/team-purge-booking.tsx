import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { ChangeReasonPicker } from './change-reason-picker';
import { PURGE_REASONS } from '@/lib/change-reasons';
import {
  purgeCancelledAppointment,
  purgeMovedHistoryAdmin,
  purgeExternalEventAdmin,
  purgePatientDossierAdmin,
} from '@/lib/team-appointments.functions';
import { supabase } from '@/integrations/supabase/client';

/** Shown only in Admin view to real admin accounts; the server always re-checks the admin role. */
export function TeamPurgeBooking({
  bookingId,
  historyId,
  external,
  adminView = false,
  onDone,
}: {
  bookingId?: string | undefined;
  historyId?: string | undefined;
  external?: { practitioner: 'peggy' | 'lucie' | 'sophie'; googleEventId: string; title: string; start: string; end: string; location?: string } | undefined;
  adminView?: boolean;
  onDone: () => void;
}) {
  const purgeBooking = useServerFn(purgeCancelledAppointment);
  const purgeHistory = useServerFn(purgeMovedHistoryAdmin);
  const purgeExternal = useServerFn(purgeExternalEventAdmin);
  const [admin, setAdmin] = useState(false), [open, setOpen] = useState(false), [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  useEffect(() => { void supabase.auth.getUser().then(async ({ data }) => { if (!data.user) return; const r = await supabase.rpc('has_role', { _user_id: data.user.id, _role: 'admin' }); setAdmin(!!r.data); }); }, []);
  if (!admin || !adminView || (!bookingId && !historyId && !external)) return null;
  async function run() {
    if (!reason) return;
    if (!window.confirm('Supprimer définitivement ce rendez-vous de l’agenda ? Une trace complète sera archivée dans le dossier Drive « Suppression définitive ».')) return;
    setBusy(true); setMessage('');
    try {
      const r = historyId
        ? await purgeHistory({ data: { historyId, reason } })
        : external
          ? await purgeExternal({ data: { ...external, reason } })
          : await purgeBooking({ data: { bookingId: bookingId as string, reason } });
      setMessage(`Rendez-vous supprimé définitivement.${r.logged ? ' Archive enregistrée dans Drive « Suppression définitive ».' : ' La trace Drive n’a pas pu être créée pour le moment.'}`);
      setOpen(false);
      onDone();
    }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Suppression impossible.'); }
    finally { setBusy(false); }
  }
  return <div className="grid gap-2 border-t pt-3">
    {!open ? <Button variant="destructive" type="button" onClick={() => setOpen(true)}><Trash2 className="size-4" />Suppression définitive</Button> : <>
      <ChangeReasonPicker label="Raison de la suppression" reasons={PURGE_REASONS} onChange={setReason} />
      <div className="flex flex-wrap gap-2"><Button variant="destructive" type="button" disabled={busy || !reason} onClick={() => void run()}>{busy ? 'Suppression…' : 'Confirmer la suppression définitive'}</Button><Button variant="medicalOutline" type="button" onClick={() => setOpen(false)}>Retour</Button></div>
    </>}
    {message && <p role="status">{message}</p>}
  </div>;
}

export function TeamPurgePatientDossier({
  patientId,
  bookingId,
  patientName,
  adminView,
  onDone,
}: {
  patientId?: string | undefined;
  bookingId?: string | undefined;
  patientName: string;
  adminView: boolean;
  onDone: () => void;
}) {
  const purgeDossier = useServerFn(purgePatientDossierAdmin);
  const [admin, setAdmin] = useState(false), [open, setOpen] = useState(false), [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  useEffect(() => { void supabase.auth.getUser().then(async ({ data }) => { if (!data.user) return; const r = await supabase.rpc('has_role', { _user_id: data.user.id, _role: 'admin' }); setAdmin(!!r.data); }); }, []);
  if (!admin || !adminView || (!patientId && !bookingId)) return null;

  async function run() {
    if (!reason) return;
    if (!window.confirm(`Supprimer définitivement le dossier complet de ${patientName} ? Toutes ses informations seront archivées dans le dossier Drive « Suppression définitive ».`)) return;
    setBusy(true); setMessage('');
    try {
      const r = await purgeDossier({ data: { ...(patientId ? { patientId } : {}), ...(bookingId ? { bookingId } : {}), reason } });
      setMessage(`Dossier supprimé définitivement.${r.logged ? ' Archive enregistrée dans Drive « Suppression définitive ».' : ' La copie Drive n’a pas pu être créée pour le moment.'}`);
      setOpen(false);
      onDone();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Suppression définitive impossible.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="grid gap-2">
    {!open ? (
      <Button variant="destructive" type="button" onClick={() => setOpen(true)}><Trash2 className="size-4" />Suppression définitive</Button>
    ) : (
      <div className="grid gap-2 rounded-md border border-destructive/40 bg-card p-3">
        <ChangeReasonPicker label={`Raison de la suppression du dossier (${patientName})`} reasons={PURGE_REASONS} onChange={setReason} />
        <div className="flex flex-wrap gap-2">
          <Button variant="destructive" type="button" disabled={busy || !reason} onClick={() => void run()}>{busy ? 'Suppression…' : 'Confirmer la suppression définitive'}</Button>
          <Button variant="medicalOutline" type="button" onClick={() => setOpen(false)}>Retour</Button>
        </div>
      </div>
    )}
    {message && <p role="status" className="text-sm">{message}</p>}
  </div>;
}
