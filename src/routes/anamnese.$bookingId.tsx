import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { TeamSecurity } from "@/components/team-security";
import { ClinicalSharing } from "@/components/clinical-sharing";
import { storeClinicalPhotos, loadClinicalPhotos } from "@/lib/clinical-photos";
import { TeamLogin } from "@/components/team-login";
import { supabase } from "@/integrations/supabase/client";
import { getAnamnesis, saveAnamnesis } from "@/lib/anamnesis.functions";
import { newPatient, newVisit, migratePatient, type Patient, type Visit } from "@/lib/anamnesis/model";
import { IdentityStep, HistoryStep, ConsultStep, ActsStep, DressingStep } from "@/components/anamnesis/steps";
import { PodologyEvaluation } from "@/components/anamnesis/podology-evaluation";
import { pageMeta } from "@/lib/site-content";
import { PatientCheckout } from '@/components/patient-checkout';

export const Route = createFileRoute("/anamnese/$bookingId")({ staticData: { sitemap: false }, head: ({ params }) => pageMeta("Anamnèse privée — Ô Cœur du Pied", "Fiche clinique privée, réservée aux praticiennes autorisées.", undefined, `/anamnese/${params.bookingId}`, true), component: Page });
function Page() {
  const { bookingId } = Route.useParams();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);
  return <main className="site-width section-space team-private"><h1>Anamnèse podologique</h1>{signedIn === null ? <p>Chargement…</p> : signedIn ? <TeamSecurity><Dossier key={bookingId} bookingId={bookingId} /></TeamSecurity> : <TeamLogin returnPath={`/anamnese/${bookingId}`} />}</main>;
}
function Dossier({ bookingId }: { bookingId: string }) {
  const load = useServerFn(getAnamnesis);
  const save = useServerFn(saveAnamnesis);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [version, setVersion] = useState(0);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    let active = true;
    load({ data: { bookingId } }).then(async ({ booking: b, record }) => {
      if (!active) return;
      const p = record ? migratePatient(record.dossier as unknown as Patient) : { ...newPatient(), id: b.id, nom: b.last_name, prenom: b.first_name, naissance: b.birth_date, adresse: b.address, tel: b.phone, email: b.email ?? "", visits: [{ ...newVisit(), date: new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(b.starts_at)), praticienne: b.practitioner === "Peggy" || b.practitioner === "Lucie" || b.practitioner === "Sophie" ? b.practitioner : "", lieu: b.location === "domicile" ? "Domicile" : "Cabinet", motif: b.care } as Visit] };
      const hydrated = await loadClinicalPhotos(p);
      if (active) { setPatient(hydrated); setVersion(record?.version ?? 0); }
    }).catch(e => { if (active) setError(e instanceof Error ? e.message : "Chargement impossible."); });
    return () => { active = false; };
  }, [bookingId, load]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const update = (next: Patient) => { setPatient(next); setDirty(true); setNotice(""); };
  if (!patient) return <div className="grid gap-4"><p role={error ? "alert" : undefined}>{error || "Chargement de la fiche…"}</p><Link to="/outils">Retour aux outils</Link></div>;
  const visit = patient.visits[0];
  if (!visit) return <p role="alert">Cette fiche ne contient pas de consultation.</p>;
  const set = <K extends keyof Patient>(key: K, value: Patient[K]) => update({ ...patient, [key]: value });
  const setV = <K extends keyof Visit>(key: K, value: Visit[K]) => update({ ...patient, visits: patient.visits.map((v, i) => i === 0 ? { ...v, [key]: value } : v) });
  return <div className="anamnesis-shell grid gap-5 mt-6">
    <div className="flex flex-wrap items-center gap-3"><h2 className="mr-auto">{patient.nom.toUpperCase()} {patient.prenom} · {new Date(`${patient.naissance}T12:00:00`).toLocaleDateString("fr-BE")}</h2><Button asChild variant="medicalOutline"><Link to="/outils">Retour aux rendez-vous</Link></Button></div>
    {patient.allergie && <p className="text-destructive font-semibold">ALLERGIE : {patient.allergieDetail || "à préciser"}</p>}
    <nav className="flex flex-wrap gap-2" aria-label="Étapes de l’anamnèse">{["Identité", "Antécédents", "Consultation", "Évaluation", "Actes", "Pansements"].map((label, i) => <Button key={label} variant={step === i ? "medical" : "medicalOutline"} aria-current={step === i ? "step" : undefined} onClick={() => setStep(i)}>{label}</Button>)}</nav>
    <div className="grid gap-5">{step === 0 && <IdentityStep p={patient} set={set} />}{step === 1 && <HistoryStep p={patient} set={set} />}{step === 2 && <ConsultStep v={visit} setV={setV} />}{step === 3 && <PodologyEvaluation v={visit} onChange={feet => setV("pieds", feet)} />}{step === 4 && <ActsStep v={visit} setV={setV} />}{step === 5 && <DressingStep v={visit} setV={setV} />}</div>
    {error && <p role="alert" className="text-destructive">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className="flex flex-wrap gap-3"><Button variant="medical" disabled={busy || !dirty} onClick={async () => {
      setBusy(true); setError("");
      try { const stored = await storeClinicalPhotos(patient, bookingId); const result = await save({ data: { bookingId, version, dossier: stored } }); setPatient(await loadClinicalPhotos(stored)); setVersion(result.version); setDirty(false); setNotice(result.driveArchived ? "Fiche enregistrée et archivée dans Google Drive." : "Fiche enregistrée. La copie Google Drive sera réessayée à la prochaine ouverture ou sauvegarde."); }
      catch (e) { setError(e instanceof Error ? e.message : "Enregistrement impossible."); }
      finally { setBusy(false); }
    }}>{busy ? "Enregistrement…" : "Enregistrer la fiche"}</Button><p className="self-center text-sm">{dirty ? "Modifications non enregistrées." : "Fiche à jour."}</p></div>
    <ClinicalSharing bookingId={bookingId} />
    <PatientCheckout bookingId={bookingId} practitioner={visit.praticienne} location={visit.lieu==='Domicile'?'domicile':'cabinet'} />
  </div>;
}