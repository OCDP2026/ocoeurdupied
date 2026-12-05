import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Camera } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { PhotoAssistance } from './anamnesis/photo-assistance';
import { getAnamnesis, saveAnamnesis } from '@/lib/anamnesis.functions';
import { loadClinicalPhotos, storeClinicalPhotos } from '@/lib/clinical-photos';
import { migratePatient, newPatient, newVisit, type Patient, type Visit } from '@/lib/anamnesis/model';
import { visitToday } from '@/lib/anamnesis/visit-details';
import { photoConsentError } from '@/lib/anamnesis/photo-policy';
import { missingPhotoDate } from '@/lib/anamnesis/photo-gallery';
import { missingContactPatch } from '@/lib/doctoranytime-email';
import { createPendingPhotoFiche, findPhotoFicheMatch, saveTeamPatient, updatePendingPhotoFiche } from '@/lib/team-patients';
import { extractUrlsFromText } from '@/lib/timetree-import';
import { supabase } from '@/integrations/supabase/client';
import { formatUserErrorMessage } from '@/lib/user-error-message';

export type PhotoIdentity = {
  firstName: string;
  lastName: string;
  birthDate?: string | null | undefined;
  phone?: string | null | undefined;
  email?: string | null | undefined;
  address?: string | null | undefined;
  location?: 'cabinet' | 'domicile' | null | undefined;
};

export function TeamPhotoModal({
  open,
  onOpenChange,
  bookingId,
  patientId,
  visitDate,
  practitioner,
  patientLabel,
  identity,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId?: string | undefined;
  patientId?: string | undefined;
  visitDate?: string | undefined;
  practitioner?: string | undefined;
  patientLabel: string;
  /** Identity shown on an agenda appointment that has no linked fiche yet. */
  identity?: PhotoIdentity | undefined;
  onSaved?: (() => void) | undefined;
}) {
  const loadBooking = useServerFn(getAnamnesis);
  const saveBooking = useServerFn(saveAnamnesis);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [version, setVersion] = useState(0);
  const [visitIndex, setVisitIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [info, setInfo] = useState('');
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  /** Fiche found or created for an appointment opened without one. */
  const [linked, setLinked] = useState<{ kind: 'booking' | 'patient' | 'pending'; id: string } | null>(null);
  const effBookingId = bookingId ?? (linked?.kind === 'booking' ? linked.id : undefined);
  const effPatientId = bookingId ? undefined : patientId ?? (linked && linked.kind !== 'booking' ? linked.id : undefined);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError('');
    setNotice('');
    setDirty(false);
    setConfirmDiscard(false);
    const targetDay = visitDate?.slice(0, 10) || visitToday();

    const pickVisit = (p: Patient, defaultPrac: string, defaultLieu: 'Cabinet' | 'Domicile') => {
      const idx = p.visits.findIndex((v) => v.date === targetDay);
      if (idx >= 0) return { p, idx };
      const prac = defaultPrac === 'Peggy' || defaultPrac === 'Lucie' || defaultPrac === 'Sophie' ? defaultPrac : '';
      const next: Patient = { ...p, visits: [...p.visits, { ...newVisit(), date: targetDay, praticienne: prac, lieu: defaultLieu }] };
      return { p: next, idx: next.visits.length - 1 };
    };

    setInfo('');
    setLinked(null);

    const fromBooking = async (id: string) => {
      const { booking: b, record } = await loadBooking({ data: { bookingId: id } });
      if (!active) return;
      const base = record
        ? migratePatient(record.dossier as unknown as Patient)
        : {
            ...newPatient(),
            id: b.id,
            nom: b.last_name,
            prenom: b.first_name,
            naissance: b.birth_date,
            adresse: b.address,
            tel: b.phone,
            email: b.email ?? '',
            visits: [],
          };
      const hydrated = await loadClinicalPhotos(base);
      const { p, idx } = pickVisit(hydrated, b.practitioner, b.location === 'domicile' ? 'Domicile' : 'Cabinet');
      if (active) {
        setPatient(p);
        setVersion(record?.version ?? 0);
        setVisitIndex(idx);
      }
    };

    const fromPatient = async (id: string) => {
      const { data, error: err } = await supabase.from('team_patients').select('id,practitioner,record').eq('id', id).single();
      if (!active) return;
      if (err || !data) throw new Error('Fiche patient inaccessible.');
      const base = migratePatient({ ...newPatient(), ...(data.record as unknown as Patient) });
      const patch = identity ? missingContactPatch(base, { phone: identity.phone, email: identity.email }) : null;
      const hydrated = await loadClinicalPhotos(patch ? { ...base, ...patch } : base);
      const { p, idx } = pickVisit(hydrated, data.practitioner ?? practitioner ?? '', 'Cabinet');
      if (active) { setPatient(p); setVisitIndex(idx); }
    };

    const fromIdentity = async (who: PhotoIdentity) => {
      const draft: Patient = {
        ...newPatient(),
        nom: who.lastName.trim(),
        prenom: who.firstName.trim(),
        naissance: who.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(who.birthDate) ? who.birthDate : '',
        adresse: who.address ?? '',
        tel: who.phone ?? '',
        email: who.email ?? '',
        ficheACompleter: true,
        visits: [],
      };
      const match = await findPhotoFicheMatch(draft).catch(() => null);
      if (!active) return;
      if (match) {
        try {
          if (match.kind === 'booking') await fromBooking(match.id);
          else await fromPatient(match.id);
          if (!active) return;
          setLinked(match);
          setInfo('Fiche existante de ce patient reliée automatiquement à ce rendez-vous.');
          return;
        } catch {
          if (!active) return;
          setLinked(null);
        }
      }
      const { p, idx } = pickVisit(draft, practitioner ?? '', who.location === 'domicile' ? 'Domicile' : 'Cabinet');
      setPatient(p);
      setVisitIndex(idx);
      setInfo('Aucune fiche n’était reliée à ce rendez-vous : une « Fiche à compléter » sera créée et reliée automatiquement lors de l’enregistrement des photos.');
    };

    void (async () => {
      try {
        if (bookingId) await fromBooking(bookingId);
        else if (patientId) await fromPatient(patientId);
        else await fromIdentity(identity ?? { firstName: '', lastName: patientLabel });
      } catch (e) {
        if (active) setError(formatUserErrorMessage(e, 'Chargement des photos impossible.'));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- identity is read when the window opens
  }, [open, bookingId, patientId, visitDate, practitioner, loadBooking]);

  const visit = patient?.visits[visitIndex];
  const setV = <K extends keyof Visit>(key: K, value: Visit[K]) => {
    setPatient((current) => current ? { ...current, visits: current.visits.map((v, i) => (i === visitIndex ? { ...v, [key]: value } : v)) } : current);
    setDirty(true);
    setConfirmDiscard(false);
    setNotice('');
  };

  const requestClose = (nextOpen: boolean) => {
    if (nextOpen) { onOpenChange(true); return; }
    if (dirty && !busy && !confirmDiscard) { setConfirmDiscard(true); return; }
    setConfirmDiscard(false);
    setDirty(false);
    onOpenChange(false);
  };

  const handleSave = async () => {
    if (!patient) return;
    const consentErr = photoConsentError(patient.visits);
    if (consentErr) { setError(consentErr); return; }
    if (missingPhotoDate(patient.visits)) { setError('Veuillez renseigner la date et l’heure de prise de chaque nouvelle photo.'); return; }
    setBusy(true);
    setError('');
    try {
      if (effBookingId) {
        const stored = await storeClinicalPhotos(patient, effBookingId);
        let finalDossier = stored;
        let res: { version: number; driveArchived: boolean; contactsSynced: boolean };
        try {
          res = await saveBooking({ data: { bookingId: effBookingId, version, dossier: stored } });
        } catch (firstErr) {
          const msg = firstErr instanceof Error ? firstErr.message : '';
          if (!/changé/i.test(msg)) throw firstErr;
          const fresh = await loadBooking({ data: { bookingId: effBookingId } });
          const latestBase = fresh.record ? migratePatient(fresh.record.dossier as unknown as Patient) : stored;
          const editedVisit = stored.visits[visitIndex];
          const mergedVisits = [...latestBase.visits];
          if (editedVisit) {
            const matchIdx = mergedVisits.findIndex((v) => v.id === editedVisit.id || v.date === editedVisit.date);
            if (matchIdx >= 0) {
              mergedVisits[matchIdx] = {
                ...mergedVisits[matchIdx]!,
                photosAvant: editedVisit.photosAvant,
                photosApres: editedVisit.photosApres,
                photosPansement: editedVisit.photosPansement,
                pieds: editedVisit.pieds,
                ...(editedVisit.photoConsent ? { photoConsent: editedVisit.photoConsent } : {}),
                ...(editedVisit.aiFields ? { aiFields: editedVisit.aiFields } : {}),
                ...(editedVisit.aiWarnings ? { aiWarnings: editedVisit.aiWarnings } : {}),
                ...(editedVisit.aiReport ? { aiReport: editedVisit.aiReport } : {}),
                ...(editedVisit.compteRendu !== undefined ? { compteRendu: editedVisit.compteRendu } : {}),
                ...(editedVisit.compteRenduValideLe ? { compteRenduValideLe: editedVisit.compteRenduValideLe } : {}),
              };
            } else {
              mergedVisits.push(editedVisit);
            }
          }
          finalDossier = { ...latestBase, visits: mergedVisits };
          res = await saveBooking({ data: { bookingId: effBookingId, version: fresh.record?.version ?? 0, dossier: finalDossier } });
        }
        setPatient(await loadClinicalPhotos(finalDossier));
        setVersion(res.version);
        setDirty(false);
        setConfirmDiscard(false);
        setNotice(res.driveArchived ? 'Photos enregistrées et archivées dans Google Drive.' : 'Photos enregistrées.');
      } else if (effPatientId && linked?.kind !== 'pending') {
        const stored = await storeClinicalPhotos(patient, effPatientId);
        await saveTeamPatient(stored, practitioner ?? null, effPatientId);
        setPatient(await loadClinicalPhotos(stored));
        setDirty(false);
        setConfirmDiscard(false);
        setNotice('Photos enregistrées dans la fiche patient.');
      } else {
        const ficheId = effPatientId ?? await createPendingPhotoFiche(patient, practitioner ?? null);
        setLinked({ kind: 'pending', id: ficheId });
        const stored = await storeClinicalPhotos(patient, ficheId);
        await updatePendingPhotoFiche(ficheId, stored);
        setPatient(await loadClinicalPhotos(stored));
        setInfo('');
        setDirty(false);
        setConfirmDiscard(false);
        setNotice('Photos enregistrées. Une « Fiche à compléter » a été créée et reliée à ce rendez-vous dans Patients.');
      }
      onSaved?.();
    } catch (e) {
      setError(formatUserErrorMessage(e, 'Enregistrement des photos impossible.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={requestClose}>
      <DialogContent className="patient-calendar-dialog p3-photo-dialog">
        <DialogTitle className="p3-photo-title"><Camera className="size-5" />Photos soins — Avant-Après</DialogTitle>
        <DialogDescription>{patientLabel}{visit ? ` · Visite du ${new Date(`${visit.date}T12:00:00`).toLocaleDateString('fr-BE')}` : ''}</DialogDescription>

        {loading && <p role="status" className="text-sm">Chargement des photos…</p>}
        {!loading && visit && (
          <div className="podology-section podology-photos rounded-lg p-3">
            <PhotoAssistance v={visit} setV={setV} bookingId={effBookingId} defaultPractitioner={practitioner} />
            {(() => {
              const links = [...new Set([...(visit.externalPhotoLinks ?? []), ...extractUrlsFromText(`${visit.suivi ?? ''} ${visit.notes ?? ''}`)])];
              if (!links.length) return null;
              return (
                <div className="mt-3 grid gap-1 rounded-lg border border-border bg-secondary/40 p-2.5">
                  <p className="text-xs font-semibold">Liens photos TimeTree (suivi du soin)</p>
                  {links.map((url, idx) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline break-all">
                      Photo TimeTree {links.length > 1 ? idx + 1 : ''} ↗ ({url})
                    </a>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {info && <p role="status" className="text-sm text-muted-foreground">{info}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="text-sm font-semibold text-primary">{notice}</p>}
        {confirmDiscard && (
          <div role="alert" className="grid gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <p className="font-semibold text-destructive">Des photos ou modifications ne sont pas encore enregistrées.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="medical" size="sm" disabled={busy} onClick={() => void handleSave()}>Enregistrer maintenant</Button>
              <Button type="button" variant="medicalOutline" size="sm" onClick={() => { setDirty(false); setConfirmDiscard(false); onOpenChange(false); }}>Fermer sans enregistrer</Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {visit && (
            <Button type="button" variant="medical" className="action-save-patient flex-1" disabled={busy} onClick={() => void handleSave()}>
              {busy ? 'Enregistrement…' : 'Enregistrer les photos'}
            </Button>
          )}
          <Button type="button" variant="medicalOutline" onClick={() => requestClose(false)}>Fermer</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}