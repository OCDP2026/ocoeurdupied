import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Link2 } from 'lucide-react';
import { Button } from './ui/button';
import { findLinkableBookings, transferBookingInfo } from '@/lib/team-booking-link.functions';
import { formatUserErrorMessage } from '@/lib/user-error-message';

type Candidate = Awaited<ReturnType<typeof findLinkableBookings>>[number];
const dtFmt = new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', dateStyle: 'short', timeStyle: 'short' });

/** Lets a practitioner transfer missing info from the current booking to another booking (e.g. when cancelling a duplicate). */
export function BookingTransferPanel({
  bookingId,
  showCancelDuplicate = true,
  onDone,
}: {
  bookingId: string;
  showCancelDuplicate?: boolean;
  onDone: (info: { cancelledSource: boolean; summary: string }) => void;
}) {
  const findFn = useServerFn(findLinkableBookings);
  const transferFn = useServerFn(transferBookingInfo);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [targetId, setTargetId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const openPanel = async () => {
    if (open) { setOpen(false); return; }
    setOpen(true);
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const list = await findFn({ data: { bookingId } });
      setCandidates(list);
      setTargetId(list[0]?.id ?? '');
    } catch (e) {
      setError(formatUserErrorMessage(e, 'Impossible de rechercher les autres fiches.'));
    } finally {
      setLoading(false);
    }
  };

  const runTransfer = async (cancelSourceAsDuplicate: boolean) => {
    if (!targetId) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await transferFn({
        data: {
          sourceBookingId: bookingId,
          targetBookingId: targetId,
          cancelSourceAsDuplicate,
          markTargetOk: true,
        },
      });
      const fieldsText = res.transferredFields.length
        ? `Infos transférées (${res.transferredFields.join(', ')})`
        : 'Fiches reliées (aucune nouvelle info à copier)';
      const summary = res.cancelledSource
        ? `${fieldsText} et doublon annulé (créneau libéré, hors totaux).`
        : `${fieldsText}.`;
      setNotice(summary);
      onDone({ cancelledSource: res.cancelledSource, summary });
    } catch (e) {
      setError(formatUserErrorMessage(e, 'Le transfert d’informations a échoué.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-2 rounded-lg border border-border bg-secondary/40 p-2.5">
      <Button type="button" variant="medicalOutline" size="sm" className="w-full justify-start whitespace-normal h-auto py-2 text-left" disabled={loading || busy} onClick={() => void openPanel()}>
        <Link2 className="size-4 shrink-0" />
        <span>{open ? 'Masquer le transfert d’infos' : 'Relier / transférer les infos de cette fiche à l’autre'}</span>
      </Button>
      {open && (
        <div className="grid gap-2 pt-1 text-sm">
          {loading && <p className="text-muted-foreground">Recherche des fiches correspondantes…</p>}
          {!loading && !candidates.length && (
            <p className="text-muted-foreground">Aucune autre fiche de ce patient ou du même jour n’a été trouvée.</p>
          )}
          {!loading && candidates.length > 0 && (
            <>
              <label className="grid gap-1">
                <span className="font-medium">Fiche à conserver (recevra les infos manquantes) :</span>
                <select className="input" value={targetId} disabled={busy} onChange={e => setTargetId(e.target.value)}>
                  {candidates.map(c => (
                    <option key={c.id} value={c.id}>
                      {dtFmt.format(new Date(c.starts_at))} · {c.last_name.toUpperCase()} {c.first_name} · {c.practitioner} · {c.location === 'domicile' ? 'Domicile' : 'Cabinet'}{c.sameDay && c.samePatient ? ' (Doublon probable)' : ''}{c.status === 'cancelled' ? ' (Annulé)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-xs text-muted-foreground">Copie les coordonnées, notes, dossier et lien Google Agenda manquants sans effacer ce qui existe déjà sur la fiche retenue.</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="medicalOutline" disabled={busy || !targetId} onClick={() => void runTransfer(false)}>
                  {busy ? 'Transfert…' : 'Transférer les infos'}
                </Button>
                {showCancelDuplicate && (
                  <Button type="button" size="sm" variant="medical" disabled={busy || !targetId} onClick={() => void runTransfer(true)}>
                    {busy ? 'Traitement…' : 'Transférer et annuler ce doublon'}
                  </Button>
                )}
              </div>
            </>
          )}
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          {notice && <p role="status" className="text-xs font-semibold text-primary">{notice}</p>}
        </div>
      )}
    </div>
  );
}