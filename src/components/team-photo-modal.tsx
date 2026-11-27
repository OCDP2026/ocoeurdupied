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
import { saveTeamPatient } from '@/lib/team-patients';
import { supabase } from '@/integrations/supabase/client';

export function TeamPhotoModal({
  open,
  onOpenChange,
  bookingId,
  patientId,
  visitDate,
  practitioner,
  patientLabel,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId?: string | undefined;
  patientId?: string | undefined;
  visitDate?: string | undefined;
  practitioner?: string | undefined;
  patientLabel: string;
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

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError('');
    setNotice('');
    const targetDay = visitDate?.slice(0, 10) || visitToday();

    const pickVisit = (p: Patient, defaultPrac: string, defaultLieu: 'Cabinet' | 'Domicile') => {
      const idx = p.visits.findIndex((v) => v.date === targetDay);
      if (idx >= 0) return { p, idx };
      const prac = defaultPrac === 'Peggy' || defaultPrac === 'Lucie' || defaultPrac === 'Sophie' ? defaultPrac : '';
      const next: Patient = { ...p, visits: [...p.visits, { ...newVisit(), date: targetDay, praticienne: prac, lieu: defaultLieu }] };
      return { p: next, idx: next.visits.length - 1 };
    };

    if (bookingId) {
      void loadBooking({ data: { bookingId } })
        .then(async ({ booking: b, record }) => {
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
        })
        .catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Chargement des photos impossible.'); })
        .finally(() => { if (active) setLoading(false); });
    } else if (patientId) {
      void (async () => {
        try {
          const { data, error: err } = await supabase.from('team_patients').select('id,practitioner,record').eq('id', patientId).single();
          if (!active) return;
          if (err || !data) { setError('Fiche patient inaccessible.'); return; }
          const base = migratePatient({ ...newPatient(), ...(data.record as unknown as Patient) });
          const hydrated = await loadClinicalPhotos(base);
          const { p, idx } = pickVisit(hydrated, data.practitioner ?? practitioner ?? '', 'Cabinet');
          if (active) { setPatient(p); setVisitIndex(idx); }
        } finally {
          if (active) setLoading(false);
        }
      })();
    } else {
      setLoading(false);
      setError('Fiche clinique non reliée à ce rendez-vous.');
    }

    return () => { active = false; };
  }, [open, bookingId, patientId, visitDate, practitioner, loadBooking]);

  const visit = patient?.visits[visitIndex];
  const setV = <K extends keyof Visit>(key: K, value: Visit[K]) => {
    setPatient((current) => current ? { ...current, visits: current.visits.map((v, i) => (i === visitIndex ? { ...v, [key]: value } : v)) } : current);
    setNotice('');
  };

  const handleSave = async () => {
    if (!patient) return;
    const consentErr = photoConsentError(patient.visits);
    if (consentErr) { setError(consentErr); return; }
    if (missingPhotoDate(patient.visits)) { setError('Veuillez renseigner la date et l’heure de prise de chaque nouvelle photo.'); return; }
    setBusy(true);
    setError('');
    try {
      if (bookingId) {
        const stored = await storeClinicalPhotos(patient, bookingId);
        const res = await saveBooking({ data: { bookingId, version, dossier: stored } });
        setPatient(await loadClinicalPhotos(stored));
        setVersion(res.version);
        setNotice(res.driveArchived ? 'Photos enregistrées et archivées dans Google Drive.' : 'Photos enregistrées.');
      } else if (patientId) {
        const stored = await storeClinicalPhotos(patient, patientId);
        await saveTeamPatient(stored, practitioner ?? null, patientId);
        setPatient(await loadClinicalPhotos(stored));
        setNotice('Photos enregistrées dans la fiche patient.');
      }
      onSaved?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement des photos impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="patient-calendar-dialog p3-photo-dialog">
        <DialogTitle className="p3-photo-title"><Camera className="size-5" />Photos soins — Avant-Après</DialogTitle>
        <DialogDescription>{patientLabel}{visit ? ` · Visite du ${new Date(`${visit.date}T12:00:00`).toLocaleDateString('fr-BE')}` : ''}</DialogDescription>

        {loading && <p role="status" className="text-sm">Chargement des photos…</p>}
        {!loading && visit && (
          <div className="podology-section podology-photos rounded-lg p-3">
            <PhotoAssistance v={visit} setV={setV} bookingId={bookingId} />
          </div>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="text-sm font-semibold text-primary">{notice}</p>}

        <div className="flex flex-wrap gap-2">
          {visit && (
            <Button type="button" variant="medical" className="action-save-patient flex-1" disabled={busy} onClick={() => void handleSave()}>
              {busy ? 'Enregistrement…' : 'Enregistrer les photos'}
            </Button>
          )}
          <Button type="button" variant="medicalOutline" onClick={() => onOpenChange(false)}>Fermer</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}