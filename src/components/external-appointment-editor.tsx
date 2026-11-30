import { useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { PractitionerField } from './practitioner-field';
import { AddressSuggest } from './address-suggest';
import { ChangeReasonPicker } from './change-reason-picker';
import { Field } from './anamnesis/form';
import { TEAM_CHANGE_REASONS } from '@/lib/change-reasons';
import { CABINET_ADDRESS_LABEL } from '@/lib/appointment-share';
import { brusselsToUtc, timeToMinutes } from '@/lib/booking-rules';
import { externalAppointmentChangeSummary } from '@/lib/calendar-assignment';
import { getExternalAssignmentHistory, updateExternalAppointment } from '@/lib/calendar-assignment.functions';
import { formatUserErrorMessage } from '@/lib/user-error-message';
import type { ExternalCalendarEvent } from '@/lib/patient-calendar';

function brusselsParts(iso: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Brussels',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  const date = `${p['year']}-${p['month']}-${p['day']}`;
  const time = `${p['hour']}:${p['minute']}`;
  return { date, time, dateTime: `${date}T${time}` };
}

function addMinutesHHMM(hhmm: string, delta: number): string {
  const total = Math.max(0, Math.min(23 * 60 + 55, timeToMinutes(hhmm) + delta));
  const h = String(Math.floor(total / 60)).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function ExternalAppointmentEditor({
  event,
  patientId,
  patientLabel,
  initialLocation,
  initialAddress,
  onOpenPatient,
  onCreatePatient,
  onSaved,
}: {
  event: ExternalCalendarEvent;
  patientId?: string | undefined;
  patientLabel: string;
  initialLocation: 'cabinet' | 'domicile';
  initialAddress: string;
  onOpenPatient?: (() => void) | undefined;
  onCreatePatient?: (() => void) | undefined;
  onSaved: () => void;
}) {
  const source = event.practitioner?.toLowerCase();
  const validSource = source === 'peggy' || source === 'lucie' || source === 'sophie' ? source : null;
  const canEditGoogle = Boolean(event.googleEventId && !event.allDay && !event.unavailability && validSource);

  const initialStart = useMemo(() => (event.allDay ? { date: '', time: '09:00', dateTime: '' } : brusselsParts(event.start)), [event.allDay, event.start]);
  const initialEnd = useMemo(() => (event.allDay ? { date: '', time: '09:45', dateTime: '' } : brusselsParts(event.end)), [event.allDay, event.end]);
  const initialDuration = useMemo(() => {
    if (event.allDay) return 45;
    const mins = Math.round((Date.parse(event.end) - Date.parse(event.start)) / 60000);
    return mins >= 15 && mins <= 480 ? mins : 45;
  }, [event.allDay, event.start, event.end]);

  const initialPracName = validSource === 'lucie' ? 'Lucie' : validSource === 'sophie' ? 'Sophie' : 'Peggy';
  const [practitioner, setPractitioner] = useState<'Peggy' | 'Lucie' | 'Sophie'>(initialPracName);
  const [startLocal, setStartLocal] = useState(initialStart.dateTime);
  const [endTime, setEndTime] = useState(initialEnd.time);
  const [locationMode, setLocationMode] = useState<'cabinet' | 'domicile'>(initialLocation);
  const [address, setAddress] = useState(initialAddress);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const saveFn = useServerFn(updateExternalAppointment);
  const loadHistory = useServerFn(getExternalAssignmentHistory);
  const history = useQuery({
    queryKey: ['external-assignment-history', event.googleEventId],
    queryFn: () => loadHistory({ data: { eventId: event.googleEventId ?? '' } }),
    enabled: Boolean(event.googleEventId),
  });

  const targetKey = practitioner.toLowerCase() as 'peggy' | 'lucie' | 'sophie';
  const practitionerChanged = Boolean(validSource && targetKey !== validSource);
  const timeChanged = startLocal !== initialStart.dateTime || endTime !== initialEnd.time;
  const locationChanged =
    locationMode !== initialLocation ||
    (locationMode === 'domicile' && address.trim() !== initialAddress.trim());
  const hasChanges = practitionerChanged || timeChanged || locationChanged;

  const handleStartChange = (nextDateTime: string) => {
    setStartLocal(nextDateTime);
    const hhmm = nextDateTime.split('T')[1];
    if (hhmm && hhmm.length >= 5) {
      setEndTime(addMinutesHHMM(hhmm.slice(0, 5), initialDuration));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditGoogle || !validSource || !event.googleEventId) return;
    if (!hasChanges) { setError('Modifiez d’abord une information du rendez-vous.'); return; }
    if (!reason.trim()) { setError('Choisissez une raison (avec « Autre », précisez-la).'); return; }
    const [day, startHHMM] = startLocal.split('T');
    if (!day || !startHHMM || !endTime) { setError('Indiquez la date et les heures du rendez-vous.'); return; }
    if (timeToMinutes(endTime) <= timeToMinutes(startHHMM)) { setError('L’heure de fin doit suivre l’heure de début.'); return; }
    if (locationChanged && locationMode === 'domicile' && address.trim().length < 5) {
      setError('Indiquez l’adresse complète du soin à domicile.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const nextStartIso = new Date(brusselsToUtc(day, timeToMinutes(startHHMM))).toISOString();
      const nextEndIso = new Date(brusselsToUtc(day, timeToMinutes(endTime))).toISOString();
      const res = await saveFn({
        data: {
          eventId: event.googleEventId,
          source: validSource,
          target: targetKey,
          expectedStart: event.start,
          expectedEnd: event.end,
          start: nextStartIso,
          end: nextEndIso,
          locationMode,
          address: address.trim(),
          locationChanged,
          reason: reason.trim(),
        },
      });
      if (!res.colorUpdated) {
        setError('Rendez-vous enregistré ; la couleur Google reste à actualiser.');
      } else {
        const previousPlace = initialLocation === 'domicile' ? (initialAddress || 'À domicile') : CABINET_ADDRESS_LABEL;
        const nextPlace = locationMode === 'domicile' ? address.trim() : CABINET_ADDRESS_LABEL;
        setConfirmation(
          externalAppointmentChangeSummary({
            source: validSource,
            target: targetKey,
            expectedStart: event.start,
            expectedEnd: event.end,
            start: nextStartIso,
            end: nextEndIso,
            previousPlace,
            nextPlace,
            locationChanged,
          }),
        );
      }
      void history.refetch();
    } catch (err) {
      setError(formatUserErrorMessage(err, 'La modification du rendez-vous n’a pas pu être enregistrée.'));
    } finally {
      setBusy(false);
    }
  };

  const acknowledge = () => {
    setConfirmation('');
    onSaved();
  };

  return (
    <div className="grid gap-3">
      {canEditGoogle ? (
        <form className="grid gap-3" onSubmit={(e) => void handleSubmit(e)}>
          <fieldset disabled={busy} className="grid gap-3">
            <PractitionerField label="Praticienne" value={practitioner} editable onChange={setPractitioner} />

            <div className="grid gap-2">
              <p className="text-sm font-semibold">Lieu du rendez-vous</p>
              <div className="flex flex-wrap gap-2" aria-label="Lieu du rendez-vous">
                {(['cabinet', 'domicile'] as const).map((mode) => (
                  <Button
                    key={mode}
                    type="button"
                    size="sm"
                    variant={locationMode === mode ? 'medical' : 'medicalOutline'}
                    aria-pressed={locationMode === mode}
                    onClick={() => setLocationMode(mode)}
                  >
                    {mode === 'cabinet' ? 'Au cabinet' : 'À domicile'}
                  </Button>
                ))}
              </div>
              {locationMode === 'cabinet' ? (
                <p className="text-xs text-muted-foreground">{CABINET_ADDRESS_LABEL}</p>
              ) : (
                <Field label="Adresse du rendez-vous">
                  <AddressSuggest
                    ariaLabel="Adresse du rendez-vous"
                    className="input"
                    value={address}
                    onChange={setAddress}
                    presets={initialAddress.trim() ? [{ street: initialAddress.trim(), postalCode: '', city: '' }] : []}
                    onPick={(a) => setAddress([a.street, `${a.postalCode} ${a.city}`.trim()].filter(Boolean).join(', '))}
                  />
                </Field>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-[1fr_8.5rem]">
              <Field label="Date et heure de début">
                <input
                  className="input"
                  type="datetime-local"
                  required
                  value={startLocal}
                  onChange={(e) => handleStartChange(e.target.value)}
                />
              </Field>
              <Field label="Heure de fin">
                <input
                  className="input"
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </Field>
            </div>

            {hasChanges && (
              <div className="rdv-change-reason">
                <ChangeReasonPicker label="Raison du changement" reasons={TEAM_CHANGE_REASONS} onChange={setReason} />
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                variant="medical"
                className="action-save-appointment"
                disabled={busy || !hasChanges || !reason.trim()}
              >
                {busy ? 'Enregistrement…' : 'Enregistrer la modification'}
              </Button>
            </div>
          </fieldset>
        </form>
      ) : (
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">
            Ce rendez-vous provient d’un agenda externe en lecture seule et ne peut pas être modifié directement ici.
          </p>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        {patientId && onOpenPatient ? (
          <Button type="button" variant="medicalOutline" size="sm" onClick={onOpenPatient}>
            Ouvrir la fiche patient
          </Button>
        ) : onCreatePatient ? (
          <Button type="button" variant="medicalOutline" size="sm" onClick={onCreatePatient}>
            Créer la fiche patient
          </Button>
        ) : null}
      </div>

      {!!history.data?.length && (
        <details className="anamnesis-fold">
          <summary className="px-3 py-1.5 text-xs font-semibold">Historique des réattributions ({history.data.length})</summary>
          <div className="grid gap-2 pt-2">
            {history.data.map((h) => (
              <p key={h.id} className="text-xs text-muted-foreground">
                {new Date(h.at).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels' })} · {h.source} → {h.target} · {h.actor}
                <br />
                {h.reason}
              </p>
            ))}
          </div>
        </details>
      )}

      <Dialog open={Boolean(confirmation)} onOpenChange={(open) => { if (!open) acknowledge(); }}>
        <DialogContent className="patient-calendar-dialog">
          <DialogTitle>Modifications enregistrées</DialogTitle>
          <DialogDescription>{patientLabel}</DialogDescription>
          <p className="whitespace-pre-line text-sm">{confirmation}</p>
          <Button type="button" variant="medical" onClick={acknowledge}>Bien reçu</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}