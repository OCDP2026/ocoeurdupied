import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { migratePatient, newPatient, type Patient } from '@/lib/anamnesis/model';
import { TeamAppointmentP3 } from './team-appointment-p3';
import { TeamPatientCreate } from './team-patient-create';
import { loadClinicalPhotos } from '@/lib/clinical-photos';
import { patientMatchesSearch } from '@/lib/appointment-search';
import { isCalendarHolidayLabel } from '@/lib/accounting-review';
import { PatientBilanDates } from './patient-bilan-dates';

const fr = (d?: string) => {
  if (!d || d.startsWith('1900-01-01')) return '';
  const parsed = new Date(`${d.slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString('fr-BE');
};
const join = (xs: (string | undefined | null | false)[]) => xs.filter(Boolean).join(' · ');

/** Collect every filled text/choice of a foot evaluation, whatever its shape. */
function flatten(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string' && value.trim()) out.push(value.trim());
  else if (Array.isArray(value)) value.forEach(v => flatten(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(v => flatten(v, out));
  return out;
}

function Row({ label, value }: { label: string; value?: string | undefined }) {
  if (!value) return null;
  return <p className="text-sm"><strong>{label} :</strong> {value}</p>;
}

export function PatientSummary({ p }: { p: Patient }) {
  const v = p.visits?.[p.visits.length - 1];
  const bilan = v ? Object.values(v.bilan ?? {}).flatMap(z => [...(z.items ?? []), z.details].filter(Boolean)) : [];
  return <div className="grid gap-3">
    <section className="grid gap-1"><h4 className="font-semibold">Identité</h4>
      <Row label="Naissance" value={fr(p.naissance)} /><Row label="Téléphone" value={p.tel} /><Row label="E-mail" value={p.email} />
      <Row label="Adresse" value={join([p.adresse, join([p.cp, p.commune])])} /><Row label="Précisions" value={p.adresseInfo} />
      <Row label="Mutuelle" value={p.mutuelle} /><Row label="Référence" value={p.referral === 'Autre' ? p.referralOther : p.referral} />
      <Row label="Responsable" value={p.responsable?.nom ? join([`${p.responsable.prenom} ${p.responsable.nom}`, p.responsable.lien, p.responsable.tel]) : ''} />
    </section>
    <section className="grid gap-1"><h4 className="font-semibold">Dossier médical</h4>
      <Row label="Médecin référant" value={join([p.medecin, p.medecinTel])} />
      <Row label="Allergies" value={p.allergie ? (p.allergieDetail || 'Oui') : p.allergie === false ? 'Aucune' : ''} />
      <Row label="Pathologies" value={join((p.pathologiesList ?? []).map(x => `${x.label} (${x.periode})`))} />
      <Row label="Médication" value={join((p.medications ?? []).map(m => join([m.name, m.reason])))} />
      <Row label="Antécédents chirurgicaux" value={join((p.chirurgies ?? []).map(c => join([c.label, c.annee])))} />
    </section>
    {v && <section className="grid gap-1"><h4 className="font-semibold">Bilan podologique du {fr(v.date)}</h4>
      <Row label="Praticienne de la prise en charge" value={v.praticienne} />
      <Row label="Motif" value={join([...(v.motifs ?? []), v.motif])} /><Row label="Propos du patient" value={v.anamnese} />
      <Row label="Évaluation" value={join([...bilan, ...flatten(v.pieds)])} /><Row label="Soins" value={join([...(v.actes ?? []), v.acteAutre])} />
      {!!v.aiFields?.length && <div className="grid gap-1"><h5 className="font-semibold">Analyse photo IA</h5>{v.aiFields.map(f=><p key={f.key} className="text-sm"><strong>{f.validatedAt ? 'Validé par la praticienne' : 'À valider'} :</strong> {f.text}</p>)}</div>}
      <Row label="Compte-rendu IA avant / après" value={v.aiReport?.text} />
      <Row label="Compte-rendu du soin" value={v.compteRendu} />
      {v.photoConsent && <Row label="Autorisation photos" value={join([v.photoConsent.granted ? 'Accord patient' : 'Non autorisé',v.photoConsent.method,new Date(v.photoConsent.at).toLocaleString('fr-BE'),v.photoConsent.practitioner])} />}
      <Row label="Plan de soin" value={v.planSoin} /><Row label="Consignes" value={v.consignes} /><Row label="Notes" value={v.notes} />
    </section>}
  </div>;
}

export function TeamPatientsWithoutBooking({ search, adminView, practitioner, initialOpenId }: { search: string; adminView: boolean; practitioner?: string | undefined; initialOpenId?: string }) {
  const qc = useQueryClient();
  const [openId, setOpenId] = useState(initialOpenId??'');
  useEffect(()=>{setOpenId(initialOpenId??'');},[initialOpenId]);
  const { data = [], isLoading, error } = useQuery({ queryKey: ['team-patients'], staleTime: 60_000, queryFn: async () => {
    const { data, error } = await supabase.from('team_patients').select('id,last_name,first_name,practitioner,updated_at,record').order('updated_at', { ascending: false });
    if (error) throw error;
    return Promise.all(data.map(async r => {
      const base = migratePatient({ ...newPatient(), ...(r.record as unknown as Patient) });
      const patient = await loadClinicalPhotos(base).catch(() => base);
      return { ...r, patient };
    }));
  } });
  useEffect(() => { if (initialOpenId && data.some(r => r.id === initialOpenId)) document.getElementById(`fiche-${initialOpenId}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [initialOpenId, data]);
  const refresh = () => void qc.invalidateQueries({ queryKey: ['team-patients'] });
  const rows = data.filter(p => !isCalendarHolidayLabel(`${p.last_name} ${p.first_name}`) && (!practitioner || p.practitioner?.toLowerCase() === practitioner.toLowerCase()) && patientMatchesSearch(p.last_name,p.first_name,p.patient.naissance,search));
  return <section className="grid gap-3" aria-label="Fiches patients enregistrées"><h3 className="text-lg font-semibold">Fiches patients enregistrées</h3>
    {isLoading && <p role="status">Chargement des fiches…</p>}{error && <p role="alert">Les fiches ne peuvent pas être chargées. Réessayez.</p>}{!isLoading && !error && !rows.length && <p className="text-sm">Aucune fiche enregistrée pour le moment.</p>}
    <ul className="grid gap-3">{rows.map(r => <li key={r.id} id={`fiche-${r.id}`} className="grid gap-3 rounded-lg border border-border bg-card p-3">
      {openId === r.id
        ? <TeamPatientCreate initial={{ id: r.id, record: r.patient }} practitioner={(r.practitioner ?? undefined) as 'Peggy' | 'Lucie' | 'Sophie' | undefined} adminView={adminView} onSaved={refresh} onClose={() => setOpenId('')} />
        : <><TeamAppointmentP3
            data={{
              kind: 'patient',
              patientId: r.id,
              firstName: r.first_name,
              lastName: r.last_name,
              birthDate: r.patient.naissance || null,
              practitioner: r.practitioner ?? '',
              location: r.patient.adresse ? 'domicile' : 'cabinet',
              address: [r.patient.adresse, r.patient.cp, r.patient.commune].filter(Boolean).join(', '),
              phone: r.patient.tel,
              email: r.patient.email,
              comment: r.patient.adresseInfo ?? '',
              ficheACompleter: Boolean(r.patient.ficheACompleter),
              originLabel: r.patient.source?.kind === 'doctoranytime' || r.patient.referral?.trim().toLowerCase() === 'doctoranytime' ? 'D' : 'I',
            }}
            adminView={adminView}
            onOpenPatient={() => setOpenId(r.id)}
            onSaved={() => { refresh(); void qc.invalidateQueries({ queryKey: ['all-booked-patients'] }); }}
          />
          <details className="anamnesis-fold"><summary className="px-3 py-1.5 text-xs font-semibold">Résumé de la fiche · mise à jour le {new Date(r.updated_at).toLocaleDateString('fr-BE')}</summary><div className="grid gap-3 pt-2"><PatientSummary p={r.patient} /><PatientBilanDates patient={r.patient}/></div></details></>}
    </li>)}</ul>
  </section>;
}
