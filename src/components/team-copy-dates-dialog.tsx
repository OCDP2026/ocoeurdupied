import { useEffect, useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { monthGridDays } from '@/lib/timetree-agenda';
import { toggleCopyDate, type CopyDotTone } from '@/lib/appointment-share';
import { copyTeamAppointmentToDates, getCopyMonthDots } from '@/lib/team-appointment-actions.functions';
import { formatUserErrorMessage } from '@/lib/user-error-message';

const WEEKDAYS = ['Lu', 'Ma', 'Me', 'Jeu', 'Ve', 'Sa', 'Di'] as const;
const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1 + delta, 1, 12));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthSlash(ym: string): string {
  const [y, m] = ym.split('-');
  return `${m}/${y}`;
}

export type ExternalCopySource = {
  practitioner: 'Peggy' | 'Lucie' | 'Sophie';
  startsAt: string;
  location: 'cabinet' | 'domicile';
  firstName: string;
  lastName: string;
  birthDate?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
  address?: string | undefined;
  accessNotes?: string | undefined;
};

export function TeamCopyDatesDialog({
  open,
  onOpenChange,
  bookingId,
  externalSource,
  patientLabel,
  timeRange,
  practitioner,
  initialDate,
  adminView,
  onCopied,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId?: string | undefined;
  externalSource?: ExternalCopySource | undefined;
  patientLabel: string;
  timeRange: string;
  practitioner: string;
  initialDate: string;
  adminView: boolean;
  onCopied: () => void;
}) {
  const loadDots = useServerFn(getCopyMonthDots);
  const copyFn = useServerFn(copyTeamAppointmentToDates);
  const today = todayIso();
  const [month, setMonth] = useState(() => (initialDate || today).slice(0, 7));
  const [selected, setSelected] = useState<string[]>([]);
  const [dots, setDots] = useState<Record<string, CopyDotTone[]>>({});
  const [sendEmail, setSendEmail] = useState(false);
  const [force, setForce] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: { date: string }[]; failed: { date: string; reason: string }[] } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setError('');
    setSelected([]);
    setSendEmail(false);
    setForce(false);
    setMonth((initialDate || today).slice(0, 7));
  }, [open, initialDate, today]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void loadDots({ data: { month, ...(adminView ? {} : { practitioner }) } })
      .then((res) => { if (active) setDots(res.dots); })
      .catch(() => { if (active) setDots({}); });
    return () => { active = false; };
  }, [open, month, adminView, practitioner, loadDots]);

  const cells = useMemo(() => monthGridDays(`${month}-01`), [month]);

  const handleValidate = async () => {
    if (!selected.length || (!bookingId && !externalSource)) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const res = await copyFn({
        data: {
          ...(bookingId ? { bookingId } : { externalSource }),
          dates: selected,
          sendPatientEmail: sendEmail,
          ...(adminView && force ? { force: true } : {}),
        },
      });
      setResult(res);
      if (res.created.length > 0) {
        setSelected((prev) => prev.filter((d) => !res.created.some((c) => c.date === d)));
        onCopied();
      }
    } catch (e) {
      setError(formatUserErrorMessage(e, 'La copie des rendez-vous a échoué.'));
    } finally {
      setBusy(false);
    }
  };

  const fr = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-BE');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="patient-calendar-dialog">
        <DialogTitle className="flex items-center gap-2"><Copy className="size-4" />Copier sur plusieurs dates</DialogTitle>
        <DialogDescription>
          {patientLabel} · {timeRange} · {practitioner}. Cliquez sur une date pour la sélectionner, et une 2e fois pour la désélectionner.
        </DialogDescription>

        <div className="p3-copy-cal">
          <div className="p3-copy-head">
            <button type="button" className="tt-icon-btn" aria-label="Mois précédent" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
              <ChevronLeft className="size-4" />
            </button>
            <strong className="p3-copy-month">{formatMonthSlash(month)}</strong>
            <button type="button" className="tt-icon-btn" aria-label="Mois suivant" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
              <ChevronRight className="size-4" />
            </button>
          </div>

          <div className="p3-copy-weekdays">
            {WEEKDAYS.map((w, i) => <span key={w} className={i === 6 ? 'is-sunday' : ''}>{w}</span>)}
          </div>

          <div className="p3-copy-grid">
            {cells.map((cell) => {
              const isPicked = selected.includes(cell.iso);
              const isToday = cell.iso === today;
              const dayDots = dots[cell.iso] ?? [];
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={`p3-copy-cell${cell.inMonth ? '' : ' is-outside'}${isToday ? ' is-today' : ''}${isPicked ? ' is-picked' : ''}${cell.isSunday ? ' is-sunday' : ''}`}
                  aria-pressed={isPicked}
                  aria-label={`${fr(cell.iso)}${isPicked ? ' · sélectionnée' : ''}`}
                  onClick={() => setSelected((prev) => toggleCopyDate(prev, cell.iso))}
                >
                  <span className="p3-copy-num">{cell.dayNum}</span>
                  <span className="p3-copy-dots" aria-hidden="true">
                    {dayDots.map((t) => <span key={t} className="p3-dot" data-tone={t} />)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p3-copy-legend">
            <span><i className="p3-dot" data-tone="peggy" />RDV Peggy</span>
            <span><i className="p3-dot" data-tone="lucie" />RDV Lucie</span>
            {adminView && <span><i className="p3-dot" data-tone="sophie" />RDV Sophie</span>}
            <span><i className="p3-dot" data-tone="grey" />Annulé / déplacé</span>
            <span><i className="p3-legend-swatch is-today" />Aujourd’hui</span>
            <span><i className="p3-legend-swatch is-picked" />À copier</span>
          </div>
        </div>

        {selected.length > 0 && (
          <p className="text-sm font-semibold">
            Dates sélectionnées ({selected.length}) : {selected.map(fr).join(', ')}
          </p>
        )}

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
          Envoyer un e-mail de confirmation au patient pour ces dates
        </label>

        {adminView && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />
            Forcer l’ajout hors horaires ou zone (Admin uniquement)
          </label>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {result && (
          <div className="grid gap-1 text-sm" role="status">
            {result.created.length > 0 && (
              <p className="font-semibold text-primary">
                {result.created.length} rendez-vous ajouté(s) : {result.created.map((c) => fr(c.date)).join(', ')}.
              </p>
            )}
            {result.failed.map((f) => (
              <p key={f.date} className="text-destructive">{fr(f.date)} : {f.reason}</p>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="medical" className="action-save-appointment flex-1" disabled={busy || !selected.length} onClick={() => void handleValidate()}>
            {busy ? 'Copie en cours…' : `Valider (${selected.length})`}
          </Button>
          <Button type="button" variant="medicalOutline" onClick={() => onOpenChange(false)}>Fermer</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}