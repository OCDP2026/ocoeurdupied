import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import {
  Camera,
  Copy,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  MoreVertical,
  Navigation,
  Pencil,
  Phone,
  Share2,
  Trash2,
  UserRound,
} from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { TeamAppointmentEditor } from './team-appointment-editor';
import { ExternalAppointmentEditor } from './external-appointment-editor';
import { TeamCopyDatesDialog, type ExternalCopySource } from './team-copy-dates-dialog';
import { TeamPhotoModal } from './team-photo-modal';
import { PatientActionHistory } from './patient-action-history';
import { TeamPurgeBooking, TeamPurgePatientDossier } from './team-purge-booking';
import { ChangeReasonPicker } from './change-reason-picker';
import { TEAM_CHANGE_REASONS } from '@/lib/change-reasons';
import { BookingTransferPanel } from './booking-transfer-panel';
import { navigationLinks } from '@/lib/navigation-links';
import {
  appointmentMapsAddress,
  appointmentPlaceLabel,
  formatBirthAndAge,
  formatP3DateLine,
  whatsappAppointmentUrl,
} from '@/lib/appointment-share';
import { practitionerTone } from '@/lib/timetree-agenda';
import { resendTeamAppointmentEmail, saveTeamAppointment } from '@/lib/team-appointments.functions';
import { cancelExternalAppointment } from '@/lib/calendar-assignment.functions';
import { saveTeamAppointmentComment } from '@/lib/team-appointment-actions.functions';
import { supabase } from '@/integrations/supabase/client';
import { formatUserErrorMessage, normalizeIsoDatetime } from '@/lib/user-error-message';
import type { Patient } from '@/lib/anamnesis/model';
import type { ExternalCalendarEvent } from '@/lib/patient-calendar';
import { careOriginTitle, type CareOriginLabel } from '@/lib/care-duplicates';
import { GiftVoucherBox, parseGiftVoucher } from './gift-voucher-box';

export type P3CardData = {
  kind: 'booking' | 'patient' | 'external';
  bookingId?: string | undefined;
  patientId?: string | undefined;
  firstName: string;
  lastName: string;
  displayName?: string | undefined;
  birthDate?: string | null;
  practitioner: string;
  fichePractitioner?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  location?: 'cabinet' | 'domicile' | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  comment?: string | null;
  archived?: boolean;
  ficheACompleter?: boolean;
  originLabel?: CareOriginLabel;
  externalEvent?: ExternalCalendarEvent | undefined;
};

export function TeamAppointmentP3({
  data,
  adminView,
  agendaContext = false,
  onOpenPatient,
  onCreatePatient,
  onSaved,
  onClose,
}: {
  data: P3CardData;
  adminView: boolean;
  agendaContext?: boolean;
  onOpenPatient: () => void;
  onCreatePatient?: (() => void) | undefined;
  onSaved: () => void;
  onClose?: (() => void) | undefined;
}) {
  const saveCommentFn = useServerFn(saveTeamAppointmentComment);
  const saveAppointmentFn = useServerFn(saveTeamAppointment);
  const resendEmailFn = useServerFn(resendTeamAppointmentEmail);
  const cancelExternalFn = useServerFn(cancelExternalAppointment);

  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const editBoxRef = useRef<HTMLDivElement | null>(null);

  const [comment, setComment] = useState(data.comment ?? '');
  const [cancelReason, setCancelReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!commentOpen) setComment(data.comment ?? '');
  }, [data.comment, commentOpen]);

  useEffect(() => {
    if (editOpen) {
      editBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [editOpen]);

  const fullName = data.displayName?.trim() || `${data.lastName.toUpperCase()} ${data.firstName}`.trim();
  const birthAge = formatBirthAndAge(data.birthDate);
  const dateLine = data.startsAt ? formatP3DateLine(data.startsAt, data.endsAt) : null;
  const placeLabel = appointmentPlaceLabel(data.location, data.address);
  const mapsAddr = appointmentMapsAddress(data.location, data.address);
  const nav = mapsAddr ? navigationLinks(mapsAddr) : null;
  const tone = practitionerTone(data.practitioner, { archived: Boolean(data.archived) });
  const canModifyBooking = data.kind === 'booking' && Boolean(data.bookingId) && !data.archived;
  const isExternalOnly = data.kind === 'external' && Boolean(data.externalEvent) && !data.bookingId;
  const externalPracLower = data.externalEvent?.practitioner?.toLowerCase();
  const externalPracKey =
    externalPracLower === 'peggy' || externalPracLower === 'lucie' || externalPracLower === 'sophie'
      ? externalPracLower
      : null;
  const externalPracName =
    externalPracKey === 'lucie' ? 'Lucie' : externalPracKey === 'sophie' ? 'Sophie' : externalPracKey === 'peggy' ? 'Peggy' : null;
  const externalCopySource: ExternalCopySource | undefined =
    isExternalOnly && data.startsAt && externalPracName
      ? {
          practitioner: externalPracName,
          startsAt: data.startsAt,
          location: data.location === 'domicile' ? 'domicile' : 'cabinet',
          firstName: data.firstName || 'À compléter',
          lastName: data.lastName || fullName,
          ...(data.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(data.birthDate) ? { birthDate: data.birthDate } : {}),
          ...(data.phone ? { phone: data.phone } : {}),
          ...(data.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ? { email: data.email } : {}),
          ...(data.address ? { address: data.address } : {}),
          ...(data.comment ? { accessNotes: data.comment.slice(0, 500) } : {}),
        }
      : undefined;
  const canCopyDates = canModifyBooking || Boolean(externalCopySource);
  const canPurgeExternal = Boolean(adminView && isExternalOnly && data.externalEvent?.googleEventId && externalPracKey);
  const canCancelExternal = Boolean(isExternalOnly && !data.archived && data.startsAt && data.externalEvent?.googleEventId && externalPracKey && !data.externalEvent?.unavailability && !data.externalEvent?.allDay);
  const canDeleteAction = canModifyBooking || canCancelExternal || canPurgeExternal || (adminView && Boolean(data.bookingId || data.patientId));
  const canSaveComment = Boolean(data.bookingId || data.patientId);

  const handlePatientAction = () => {
    if (isExternalOnly && !data.patientId) {
      setErrorMsg('');
      if (onCreatePatient) {
        onCreatePatient();
      } else {
        setStatusMsg('Aucune fiche patient enregistrée pour ce rendez-vous. Utilisez « Créer patient » pour l’encoder.');
      }
      return;
    }
    onOpenPatient();
  };

  const handleSaveComment = async () => {
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      if (data.bookingId) {
        const res = await saveCommentFn({ data: { bookingId: data.bookingId, comment } });
        setComment(res.comment);
        setStatusMsg('Commentaire enregistré sur le rendez-vous.');
        setHistoryRevision(v => v + 1);
        onSaved();
      } else if (data.patientId) {
        const { data: row, error } = await supabase.from('team_patients').select('record').eq('id', data.patientId).single();
        if (error || !row) throw new Error('Fiche inaccessible.');
        const rec = row.record as unknown as Patient;
        const updated = { ...rec, adresseInfo: comment.trim() };
        const res = await supabase.from('team_patients').update({ record: JSON.parse(JSON.stringify(updated)) }).eq('id', data.patientId);
        if (res.error) throw new Error('Le commentaire n’a pas pu être enregistré.');
        setStatusMsg('Commentaire enregistré.');
        setHistoryRevision(v => v + 1);
        onSaved();
      }
    } catch (e) {
      setErrorMsg(formatUserErrorMessage(e, 'Le commentaire n’a pas pu être enregistré.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelExternal = async () => {
    const event = data.externalEvent;
    if (!event?.googleEventId || !externalPracKey || !data.startsAt) return;
    if (!cancelReason.trim()) { setErrorMsg('Précisez le motif de l’annulation.'); return; }
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await cancelExternalFn({ data: { practitioner: externalPracKey, eventId: event.googleEventId, expectedStart: data.startsAt, reason: cancelReason.trim() } });
      setCancelOpen(false);
      setStatusMsg('Rendez-vous annulé : créneau libéré et conservé en gris dans l’agenda.');
      onSaved();
      onClose?.();
    } catch (e) {
      setErrorMsg(formatUserErrorMessage(e, 'L’annulation du rendez-vous n’a pas pu aboutir. Réessayez.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!data.bookingId) return;
    if (!cancelReason.trim()) { setErrorMsg('Précisez le motif de l’annulation.'); return; }
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const prac = data.practitioner === 'Lucie' ? 'Lucie' : data.practitioner === 'Sophie' ? 'Sophie' : 'Peggy';
      const normalizedStart = normalizeIsoDatetime(data.startsAt);
      await saveAppointmentFn({
        data: {
          bookingId: data.bookingId,
          action: 'cancel',
          practitioner: prac,
          location: data.location === 'domicile' ? 'domicile' : 'cabinet',
          ...(normalizedStart ? { starts: normalizedStart } : {}),
          accessNotes: comment,
          changeReason: cancelReason.trim(),
        },
      });
      setCancelOpen(false);
      setHistoryRevision(v => v + 1);
      setStatusMsg('Rendez-vous annulé : créneau libéré et conservé en gris dans l’agenda.');
      onSaved();
      onClose?.();
    } catch (e) {
      setErrorMsg(formatUserErrorMessage(e, 'L’annulation du rendez-vous n’a pas pu aboutir. Réessayez.'));
    } finally {
      setBusy(false);
    }
  };

  const handleShareWhatsapp = () => {
    if (!data.phone || !data.startsAt) {
      setErrorMsg(!data.phone ? 'Téléphone du patient non renseigné.' : 'Aucun rendez-vous daté à partager.');
      return;
    }
    const url = whatsappAppointmentUrl(data.phone, {
      firstName: data.firstName,
      startsAt: data.startsAt,
      endsAt: data.endsAt ?? null,
      practitioner: data.practitioner,
      location: data.location ?? null,
      address: data.address ?? null,
    });
    if (!url) { setErrorMsg('Numéro WhatsApp non valide.'); return; }
    window.open(url, '_blank', 'noopener,noreferrer');
    setStatusMsg('WhatsApp ouvert avec le rappel du rendez-vous pour le patient.');
  };

  const handleShareEmail = async () => {
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      if (data.bookingId) {
        const res = await resendEmailFn({ data: { bookingId: data.bookingId } });
        setStatusMsg(res.sent ? 'E-mail du rendez-vous envoyé au patient.' : 'Cette adresse e-mail ne peut pas recevoir d’envoi.');
      } else if (data.email) {
        window.location.href = `mailto:${encodeURIComponent(data.email)}?subject=${encodeURIComponent('Votre rendez-vous — Ô Cœur du Pied')}`;
        setStatusMsg('Messagerie ouverte vers le patient.');
      } else {
        setErrorMsg('Adresse e-mail du patient non renseignée.');
      }
    } catch (e) {
      setErrorMsg(formatUserErrorMessage(e, 'Envoi de l’e-mail impossible.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={`p3-card${data.archived ? ' is-archived' : ''}`} aria-label={`Fiche ${fullName}`}>
      <div className="p3-top">
        <Button type="button" variant="medicalOutline" size="sm" className="p3-patient-btn" onClick={handlePatientAction}>
          <UserRound className="size-4" />Patient
        </Button>
        {data.originLabel && <span className="care-origin-pill" title={careOriginTitle(data.originLabel)} aria-label={`Provenance : ${careOriginTitle(data.originLabel)}`}>{data.originLabel}</span>}
        {data.practitioner && (
          <span className="p3-prac-pill" data-tone={tone}>{data.practitioner}</span>
        )}
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger asChild>
            <button type="button" className="p3-menu-btn" aria-label={`Actions pour ${fullName}`}>
              <MoreVertical className="size-5" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="p3-menu-popover" onCloseAutoFocus={event => event.preventDefault()}>
            <button
              type="button"
              className="p3-menu-item"
              onClick={() => {
                setMenuOpen(false);
                if (data.bookingId || isExternalOnly) {
                  setCommentOpen(false);
                  setEditOpen(true);
                } else {
                  handlePatientAction();
                }
              }}
            >
              <Pencil className="size-4" />Modifier
            </button>
            {canCopyDates && (
              <button type="button" className="p3-menu-item" onClick={() => { setMenuOpen(false); setCopyOpen(true); }}>
                <Copy className="size-4" />Copier sur plusieurs dates
              </button>
            )}
            {canDeleteAction && (
              <button type="button" className="p3-menu-item is-danger" onClick={() => { setMenuOpen(false); setErrorMsg(''); setCancelOpen(true); }}>
                <Trash2 className="size-4" />Supprimer
              </button>
            )}
            <button type="button" className="p3-menu-item" onClick={() => { setMenuOpen(false); setErrorMsg(''); setShareOpen(true); }}>
              <Share2 className="size-4" />Partager
            </button>
          </PopoverContent>
        </Popover>
      </div>

      <div className="p3-identity">
        <button type="button" className="p3-name-trigger" onClick={handlePatientAction}>
          <strong>{fullName}</strong>
          {birthAge && <span className="p3-birth"> – {birthAge}</span>}
        </button>
        {data.archived && <span className="p3-tag-grey">Annulé</span>}
        {data.ficheACompleter && <button type="button" className="p3-tag-accent p3-tag-button" onClick={handlePatientAction}>Fiche à compléter</button>}
      </div>

      {(() => { const gv = parseGiftVoucher(data.externalEvent?.title, data.externalEvent?.description, data.comment); return gv ? <GiftVoucherBox info={gv} /> : null; })()}
      <div className="p3-schedule">
        {dateLine ? (
          <>
            <span className="p3-day">{dateLine.dayLabel}</span>
            <strong className="p3-time">{dateLine.timeRange}</strong>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">Aucun rendez-vous enregistré</span>
        )}
      </div>

      <div className="p3-actions-row" role="group" aria-label="Actions rapides du rendez-vous">
        {data.phone ? (
          <a className="p3-act p3-act-phone" href={`tel:${data.phone.replace(/[^+\d]/g, '')}`} aria-label={`Téléphoner à ${fullName}`}>
            <Phone className="size-4" /><span>Appel</span>
          </a>
        ) : (
          <button type="button" className="p3-act p3-act-phone" disabled><Phone className="size-4" /><span>Appel</span></button>
        )}

        {agendaContext && (nav ? (
          <a className="p3-act p3-act-maps" href={nav.googleMaps} target="_blank" rel="noopener noreferrer">
            <MapPin className="size-4" /><span>Google Maps</span>
          </a>
        ) : (
          <button type="button" className="p3-act p3-act-maps" disabled><MapPin className="size-4" /><span>Google Maps</span></button>
        ))}

        {agendaContext && (nav ? (
          <a className="p3-act p3-act-waze" href={nav.waze} target="_blank" rel="noopener noreferrer">
            <Navigation className="size-4" /><span>Waze</span>
          </a>
        ) : (
          <button type="button" className="p3-act p3-act-waze" disabled><Navigation className="size-4" /><span>Waze</span></button>
        ))}

        <button type="button" className="p3-act p3-act-photo" onClick={() => setPhotoOpen(true)}>
          <Camera className="size-4" /><span>Photo</span>
        </button>

        <button type="button" className={`p3-act p3-act-comment${comment.trim() ? ' has-note' : ''}`} aria-expanded={commentOpen} onClick={() => { setEditOpen(false); setCommentOpen((v) => !v); }}>
          <MessageSquare className="size-4" /><span>Commen&#x00AD;taire</span>
        </button>
      </div>

      <p className="p3-address">
        <MapPin className="size-4 shrink-0" />
        <span>{placeLabel}</span>
      </p>

      {editOpen && (data.bookingId || (isExternalOnly && data.externalEvent)) && (
        <div ref={editBoxRef} className="p3-edit-box" aria-label="Modifier le rendez-vous">
          <div className="p3-edit-head">
            <div className="p3-edit-recap min-w-0">
              <strong className="text-sm">Modifier le rendez-vous</strong>
              <span className="p3-edit-recap-line">
                {data.practitioner && <span className="p3-prac-pill" data-tone={tone}>{data.practitioner}</span>}
                <span className="min-w-0 truncate">{fullName}{dateLine ? ` · ${dateLine.dayLabel} ${dateLine.timeRange}` : ''}</span>
              </span>
            </div>
            <Button type="button" variant="medicalOutline" size="sm" onClick={() => setEditOpen(false)}>
              Fermer
            </Button>
          </div>
          {data.bookingId ? (
            <>
              <TeamAppointmentEditor
                key={data.bookingId}
                bookingId={data.bookingId}
                readOnly={false}
                adminView={adminView}
                onlyPractitioner={data.practitioner.toLowerCase() === 'lucie' ? 'lucie' : data.practitioner.toLowerCase() === 'sophie' ? 'sophie' : 'peggy'}
                onSaved={() => { setHistoryRevision((v) => v + 1); setEditOpen(false); onSaved(); }}
              />
              <div className="flex flex-wrap gap-2 border-t border-border pt-2">
                <Button type="button" variant="medicalOutline" size="sm" onClick={handlePatientAction}>
                  Ouvrir la fiche patient
                </Button>
              </div>
            </>
          ) : isExternalOnly && data.externalEvent ? (
            <ExternalAppointmentEditor
              key={data.externalEvent.id}
              event={data.externalEvent}
              patientId={data.patientId}
              patientLabel={fullName}
              initialLocation={data.location === 'domicile' ? 'domicile' : 'cabinet'}
              initialAddress={data.location === 'domicile' ? (data.address ?? '') : ''}
              onOpenPatient={data.patientId ? () => { setEditOpen(false); onOpenPatient(); } : undefined}
              onCreatePatient={onCreatePatient ? () => { setEditOpen(false); onCreatePatient(); } : undefined}
              onSaved={() => { setEditOpen(false); onSaved(); onClose?.(); }}
            />
          ) : null}
        </div>
      )}

      {commentOpen && (
        <div className="p3-comment-box">
          {canSaveComment ? (
            <>
              <label className="grid gap-1 text-xs font-semibold">
                Note sur ce rendez-vous (accès, rappel, consigne…)
                <textarea className="input min-h-20 text-sm font-normal" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="medical" size="sm" disabled={busy} onClick={() => void handleSaveComment()}>
                  {busy ? 'Enregistrement…' : 'Enregistrer le commentaire'}
                </Button>
                <Button type="button" variant="medicalOutline" size="sm" onClick={() => setCommentOpen(false)}>Fermer</Button>
              </div>
              <PatientActionHistory bookingId={data.bookingId} patientId={data.patientId} revision={historyRevision}/>
            </>
          ) : (
            <>
              <p className="whitespace-pre-line text-sm">{comment.trim() || 'Aucune note enregistrée dans Google Agenda.'}</p>
              <p className="text-xs text-muted-foreground">Créez ou reliez une fiche patient pour enregistrer vos propres commentaires sur ce dossier.</p>
              <div className="flex flex-wrap gap-2">
                {onCreatePatient && (
                  <Button type="button" variant="medical" size="sm" onClick={() => { onCreatePatient(); }}>
                    Créer la fiche patient
                  </Button>
                )}
                <Button type="button" variant="medicalOutline" size="sm" onClick={() => setCommentOpen(false)}>Fermer</Button>
              </div>
            </>
          )}
        </div>
      )}

      {(data.bookingId || data.patientId) && <details className="p3-full-history" onToggle={event => setHistoryOpen(event.currentTarget.open)}><summary>Historique</summary>{historyOpen && <PatientActionHistory bookingId={data.bookingId} patientId={data.patientId} revision={historyRevision} />}</details>}

      {errorMsg && <p role="alert" className="text-xs text-destructive">{errorMsg}</p>}
      {statusMsg && (
        <div className="grid gap-2">
          <p role="status" className="text-xs font-semibold text-primary">{statusMsg}</p>
          {isExternalOnly && !data.patientId && onCreatePatient && (
            <Button type="button" variant="medicalOutline" size="sm" className="w-fit" onClick={() => { onCreatePatient(); }}>
              Créer la fiche patient
            </Button>
          )}
        </div>
      )}

      {canCopyDates && data.startsAt && (
        <TeamCopyDatesDialog
          open={copyOpen}
          onOpenChange={setCopyOpen}
          bookingId={data.bookingId}
          externalSource={externalCopySource}
          patientLabel={fullName}
          timeRange={dateLine?.timeRange ?? ''}
          practitioner={data.practitioner}
          initialDate={new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(data.startsAt))}
          adminView={adminView}
          onCopied={onSaved}
        />
      )}

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="patient-calendar-dialog">
          <DialogTitle>Supprimer ce rendez-vous</DialogTitle>
          <DialogDescription>
            {canModifyBooking || canCancelExternal
              ? 'Le rendez-vous sera annulé : il restera visible en gris dans l’agenda et le créneau sera immédiatement libéré.'
              : canPurgeExternal
                ? 'Ce rendez-vous issu de Google Agenda peut être supprimé définitivement par l’administration avec archivage dans Google Drive.'
                : 'Seule la vue Admin peut supprimer définitivement un dossier ou un créneau déjà annulé.'}
          </DialogDescription>
          {canModifyBooking && (
            <div className="grid gap-3">
              <ChangeReasonPicker label="Motif de la suppression" reasons={TEAM_CHANGE_REASONS} onChange={setCancelReason} />
              {data.bookingId && (
                <BookingTransferPanel
                  bookingId={data.bookingId}
                  onDone={({ cancelledSource, summary }) => {
                    setStatusMsg(summary);
                    onSaved();
                    if (cancelledSource) { setCancelOpen(false); onClose?.(); }
                  }}
                />
              )}
              <Button type="button" variant="destructive" disabled={busy || !cancelReason.trim()} onClick={() => void handleCancelBooking()}>
                {busy ? 'Annulation…' : 'Confirmer la suppression (laisser en gris)'}
              </Button>
            </div>
          )}
          {canCancelExternal && (
            <div className="grid gap-3">
              <ChangeReasonPicker label="Motif de la suppression" reasons={TEAM_CHANGE_REASONS} onChange={setCancelReason} />
              <Button type="button" variant="destructive" disabled={busy || !cancelReason.trim()} onClick={() => void handleCancelExternal()}>
                {busy ? 'Annulation…' : 'Confirmer la suppression (laisser en gris)'}
              </Button>
            </div>
          )}
          {errorMsg && <p role="alert" className="text-sm text-destructive">{errorMsg}</p>}
          {adminView && data.bookingId && (
            <div className="border-t border-border pt-3">
              <TeamPurgeBooking bookingId={data.bookingId} adminView onDone={() => { setCancelOpen(false); onSaved(); onClose?.(); }} />
            </div>
          )}
          {adminView && !data.bookingId && data.patientId && !isExternalOnly && (
            <TeamPurgePatientDossier patientId={data.patientId} patientName={fullName} adminView onDone={() => { setCancelOpen(false); onSaved(); onClose?.(); }} />
          )}
          {canPurgeExternal && data.externalEvent?.googleEventId && externalPracKey && (
            <TeamPurgeBooking
              external={{
                practitioner: externalPracKey,
                googleEventId: data.externalEvent.googleEventId,
                title: data.externalEvent.title,
                start: data.externalEvent.start,
                end: data.externalEvent.end,
                ...(data.externalEvent.location ? { location: data.externalEvent.location } : {}),
              }}
              adminView={adminView}
              onDone={() => { setCancelOpen(false); onSaved(); onClose?.(); }}
            />
          )}
          <Button type="button" variant="medicalOutline" onClick={() => setCancelOpen(false)}>Fermer</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="patient-calendar-dialog">
          <DialogTitle>Partager le rendez-vous au patient</DialogTitle>
          <DialogDescription>
            {fullName}{dateLine ? ` · ${dateLine.dayLabel} (${dateLine.timeRange})` : ''} · {placeLabel}
          </DialogDescription>
          <div className="grid gap-2">
            <Button type="button" variant="medical" disabled={!data.phone || !data.startsAt} onClick={handleShareWhatsapp}>
              <MessageCircle className="size-4" />Envoyer par WhatsApp {data.phone ? `(${data.phone})` : '— téléphone manquant'}
            </Button>
            <Button type="button" variant="medicalOutline" disabled={busy || !data.email} onClick={() => void handleShareEmail()}>
              <Mail className="size-4" />{busy ? 'Envoi en cours…' : `Envoyer par e-mail ${data.email ? `(${data.email})` : '— e-mail manquant'}`}
            </Button>
          </div>
          {errorMsg && <p role="alert" className="text-sm text-destructive">{errorMsg}</p>}
          {statusMsg && <p role="status" className="text-sm font-semibold text-primary">{statusMsg}</p>}
          <Button type="button" variant="medicalOutline" onClick={() => setShareOpen(false)}>Fermer</Button>
        </DialogContent>
      </Dialog>

      <TeamPhotoModal
        open={photoOpen}
        onOpenChange={setPhotoOpen}
        bookingId={data.bookingId}
        patientId={data.patientId}
        visitDate={data.startsAt ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(data.startsAt)) : undefined}
        practitioner={data.practitioner}
        patientLabel={fullName}
        identity={{
          firstName: data.firstName,
          lastName: data.lastName || fullName,
          birthDate: data.birthDate ?? null,
          phone: data.phone ?? null,
          email: data.email ?? null,
          address: data.address ?? null,
          location: data.location ?? null,
        }}
        onSaved={onSaved}
      />
    </article>
  );
}