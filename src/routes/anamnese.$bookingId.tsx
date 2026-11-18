import { referralChoice } from "@/lib/booking-rules";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TeamSecurity } from "@/components/team-security";
import { ClinicalSharing } from "@/components/clinical-sharing";
import { storeClinicalPhotos, loadClinicalPhotos } from "@/lib/clinical-photos";
import { TeamLogin } from "@/components/team-login";
import { supabase } from "@/integrations/supabase/client";
import { getAnamnesis, saveAnamnesis, getClinicalRevisions, exportClinicalPdf } from "@/lib/anamnesis.functions";
import { newPatient, newVisit, migratePatient, type Patient, type Visit } from "@/lib/anamnesis/model";
import { IdentityStep, HistoryStep, ConsultStep, ActsStep, DressingStep } from "@/components/anamnesis/steps";
import { PodologyEvaluation } from "@/components/anamnesis/podology-evaluation";
import { pageMeta } from "@/lib/site-content";
import { PatientCheckout } from '@/components/patient-checkout';
import { TeamAppointmentEditor } from "@/components/team-appointment-editor";

const steps = ["Identité", "Antécédents", "Consultation", "Soins du jour", "Nouveau rdv"] as const;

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
  const revisions = useServerFn(getClinicalRevisions);
  const exportPdf = useServerFn(exportClinicalPdf);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof getClinicalRevisions>>>([]);
  const [historical, setHistorical] = useState<Patient | null>(null);
  const [sendAfterSave, setSendAfterSave] = useState(false);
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
      if (!p.referral) { const ref = await supabase.from("bookings").select("referral,referral_other").eq("id", bookingId).maybeSingle(); const choice = referralChoice(ref.data?.referral); if (choice) { p.referral = choice; p.referralOther = ref.data?.referral_other ?? ""; } }
      const hydrated = await loadClinicalPhotos(p);
      if (active) { setPatient(hydrated); setVersion(record?.version ?? 0); }
    }).catch(e => { if (active) setError(e instanceof Error ? e.message : "Chargement impossible."); });
    return () => { active = false; };
  }, [bookingId, load]);
  useEffect(()=>{void revisions({data:{bookingId}}).then(setHistory).catch(()=>setError('Historique indisponible.'));},[bookingId,revisions,version]);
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
    {patient.visits.some(v=>v.id.startsWith('drive-visit-'))&&<details className="anamnesis-fold" open><summary>Visites antérieures ({patient.visits.filter(v=>v.id.startsWith('drive-visit-')).length})</summary><div className="grid gap-4 py-3">{patient.visits.filter(v=>v.id.startsWith('drive-visit-')).map(v=><div key={v.id} className="grid gap-2 border-b border-border pb-3"><strong>{new Date(`${v.date}T12:00:00`).toLocaleDateString('fr-BE')}</strong>{v.notes&&<p className="whitespace-pre-wrap text-sm">{v.notes}</p>}{v.photosAvant.length>0?<div className="grid grid-cols-3 sm:grid-cols-4 gap-2">{v.photosAvant.map(ph=>ph.data?<a key={ph.id} href={ph.data} target="_blank" rel="noopener noreferrer"><img src={ph.data} alt={`Photo du ${new Date(`${v.date}T12:00:00`).toLocaleDateString('fr-BE')}`} className="aspect-square w-full rounded-md object-cover" loading="lazy"/></a>:null)}</div>:<p className="text-sm text-muted-foreground">Aucune photo pour cette visite.</p>}</div>)}</div></details>}
    {patient.visits.some(v=>v.id.startsWith('drive-')&&!v.id.startsWith('drive-visit-'))&&<details className="anamnesis-fold"><summary>Anamnèse antérieure · informations conservées</summary>{patient.visits.filter(v=>v.id.startsWith('drive-')&&!v.id.startsWith('drive-visit-')).map(v=><div key={v.id} className="whitespace-pre-wrap text-sm py-3">{v.anamnese}</div>)}{patient.docs?.map(d=><p key={d.id}><a className="text-primary underline" href={d.link} target="_blank" rel="noopener noreferrer">{d.name} · document original et photos</a></p>)}</details>}
    <nav className="anamnesis-steps" aria-label="Étapes de l’anamnèse">{steps.map((label, i) => <Button key={label} variant={step === i ? "medical" : "medicalOutline"} aria-current={step === i ? "step" : undefined} onClick={() => setStep(i)}><span className="anamnesis-step-number">{i + 1}</span>{label}</Button>)}</nav>
    <div className="grid gap-5">{step === 0 && <IdentityStep p={patient} set={set} />}{step === 1 && <HistoryStep p={patient} set={set} />}{step === 2 && <ConsultStep v={visit} setV={setV} />}{step === 3 && <div className="grid gap-4">
      <details className="anamnesis-fold" open><summary>Évaluation des pieds</summary><PodologyEvaluation v={visit} onChange={feet => setV("pieds", feet)} /></details>
      <details className="anamnesis-fold anamnesis-fold-small"><summary>Partage du dossier <span className="text-sm font-normal">· en cas d’absence ou de transfert</span></summary><ClinicalSharing bookingId={bookingId} /></details>
      <details className="anamnesis-fold" open><summary>Actes réalisés</summary><ActsStep v={visit} setV={setV} /></details>
      <details className="anamnesis-fold"><summary>Pansements</summary><DressingStep v={visit} setV={setV} /></details>
    </div>}{step === 4 && <section className="grid gap-3"><h3 className="text-xl font-semibold">Proposer un prochain rendez-vous</h3><p className="text-sm">Les coordonnées du patient sont déjà remplies. Touchez « Voir les disponibilités » pour voir les prochaines dates libres.</p><FutureAppointments render={(key, onSaved) => <TeamAppointmentEditor key={key} patient={{ firstName: patient.prenom, lastName: patient.nom, birthDate: patient.naissance, phone: patient.tel, email: patient.email, address: patient.adresse, location: visit.lieu === "Domicile" ? "domicile" : "cabinet" }} initialPractitioner={visit.praticienne === "Peggy" || visit.praticienne === "Lucie" || visit.praticienne === "Sophie" ? visit.praticienne : undefined} onSaved={onSaved} />} /></section>}</div>
    {step < 4 && <div className="flex justify-between gap-3"><Button variant="medicalOutline" disabled={step === 0} onClick={() => { setStep(step - 1); window.scrollTo({ top: 0 }); }}>← Précédent</Button><Button variant="medicalOutline" onClick={() => { setStep(step + 1); window.scrollTo({ top: 0 }); }}>Suivant : {steps[step + 1]} →</Button></div>}
    {error && <p role="alert" className="text-destructive">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className="anamnesis-savebar"><Button variant="medical" disabled={busy || !dirty} onClick={async () => {
      setBusy(true); setError("");
      try { const stored = await storeClinicalPhotos(patient, bookingId); const result = await save({ data: { bookingId, version, dossier: stored } }); setPatient(await loadClinicalPhotos(stored)); setVersion(result.version); setDirty(false); setNotice(result.driveArchived ? "Fiche enregistrée et archivée dans Google Drive." : "Fiche enregistrée. La copie Google Drive sera réessayée à la prochaine ouverture ou sauvegarde."); if(sendAfterSave){await exportPdf({data:{bookingId,email:true}});setNotice('Fiche enregistrée et PDF envoyé au patient.');} }
      catch (e) { setError(e instanceof Error ? e.message : "Enregistrement impossible."); }
      finally { setBusy(false); }
    }}>{busy ? "Enregistrement…" : "Enregistrer la fiche"}</Button><p className="self-center text-sm">{dirty ? "Modifications non enregistrées." : "Fiche à jour."}</p></div>
    <label className="flex items-center gap-3"><input type="checkbox" checked={sendAfterSave} onChange={e=>setSendAfterSave(e.target.checked)}/>Envoyer le PDF au patient après l’enregistrement · {patient.email || 'E-mail manquant'}</label>
    <div className="flex flex-wrap gap-3"><Button variant="medicalOutline" disabled={busy||dirty} onClick={async()=>{setBusy(true);try{const r=await exportPdf({data:{bookingId,email:false}});window.open(r.url,'_blank','noopener,noreferrer');}catch(e){setError(e instanceof Error?e.message:'Export impossible.');}finally{setBusy(false);}}}>Télécharger l’anamnèse PDF</Button><Button variant="medicalOutline" disabled={busy||dirty||!patient.email} onClick={async()=>{setBusy(true);try{await exportPdf({data:{bookingId,email:true}});setNotice('PDF envoyé au patient.');}catch(e){setError(e instanceof Error?e.message:'Envoi impossible.');}finally{setBusy(false);}}}>Envoyer l’anamnèse par e-mail</Button></div>
    <section className="border-t border-border py-5"><h3 className="text-xl font-semibold">Historique du suivi</h3><div className="grid gap-3 mt-3">{Array.from(new Set(history.map(r=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.recorded_at))))).map(day=><details key={day}><summary>{new Date(`${day}T12:00:00`).toLocaleDateString('fr-BE')}</summary><ol className="grid gap-2 py-3">{history.filter(r=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.recorded_at))===day).map(r=><li key={r.version} className="flex flex-wrap items-center justify-between gap-2"><span>{new Date(r.recorded_at).toLocaleTimeString('fr-BE',{timeZone:'Europe/Brussels'})} · {r.actor_name} · version {r.version}</span><Button variant="medicalOutline" onClick={async()=>{try{setHistorical(await loadClinicalPhotos(migratePatient(r.dossier)));}catch{setError('Photos de cette version indisponibles.');}}}>Consulter cette version</Button></li>)}</ol></details>)}</div></section>
    {historical&&<section className="border-t border-border py-5 grid gap-4"><h3 className="text-xl font-semibold">Version antérieure · lecture seule</h3><Button variant="medicalOutline" onClick={()=>setHistorical(null)}>Fermer la version</Button><IdentityStep p={historical} set={()=>{}}/><HistoryStep p={historical} set={()=>{}}/>{historical.visits.map(v=><div key={v.id} className="grid gap-4"><h4>{v.date} · {v.praticienne}</h4><ConsultStep v={v} setV={()=>{}}/><PodologyEvaluation v={v} onChange={()=>{}}/><ActsStep v={v} setV={()=>{}}/><DressingStep v={v} setV={()=>{}}/></div>)}</section>}
    <PatientCheckout bookingId={bookingId} practitioner={visit.praticienne} location={visit.lieu==='Domicile'?'domicile':'cabinet'} />
  </div>;
}
function FutureAppointments({ render }: { render: (key: number, onSaved: (info?: { starts: string; practitioner: string }) => void) => ReactNode }) {
  const [saved, setSaved] = useState<{ starts: string; practitioner: string }[]>([]);
  const [key, setKey] = useState(0);
  return <div className="grid gap-3">
    {saved.length > 0 && <div className="rounded-lg border p-3"><p className="font-semibold">Rendez-vous planifiés ({saved.length})</p><ul className="text-sm">{saved.map((a, i) => <li key={i}>{new Date(`${a.starts}:00`).toLocaleString("fr-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} · {a.practitioner}</li>)}</ul></div>}
    {render(key, (info) => { if (info) setSaved((l) => [...l, info]); })}
    <p className="text-sm">Pour planifier plusieurs mois (6 mois, un an), enregistrez une date puis touchez « Ajouter une autre date ». Vous pouvez choisir « À partir du » pour chercher plus loin.</p>
    <button type="button" className="underline text-left" onClick={() => setKey((k) => k + 1)}>+ Ajouter une autre date</button>
  </div>;
}
