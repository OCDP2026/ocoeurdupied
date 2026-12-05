import { brusselsToUtc, timeToMinutes } from "@/lib/booking-rules";
import { PatientActionHistory } from "@/components/patient-action-history";
import { referralChoice } from "@/lib/booking-rules";
import { createFileRoute, Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TeamSecurity } from "@/components/team-security";
import { ClinicalSharing } from "@/components/clinical-sharing";
import { storeClinicalPhotos, loadClinicalPhotos } from "@/lib/clinical-photos";
import { TeamLogin } from "@/components/team-login";
import { supabase } from "@/integrations/supabase/client";
import { getAnamnesis, saveAnamnesis, exportClinicalPdf } from "@/lib/anamnesis.functions";
import { newPatient, newVisit, migratePatient, type Patient, type Visit } from "@/lib/anamnesis/model";
import { IdentityStep, HistoryStep, ConsultStep } from "@/components/anamnesis/steps";
import { PodologySections } from "@/components/anamnesis/podology-sections";
import { clawLocalisationError } from '@/lib/anamnesis/podology';
import { pageMeta } from "@/lib/site-content";
import { PatientCheckout } from '@/components/patient-checkout';
import { PatientPaymentHistory } from "@/components/patient-payment-history";
import { TeamReview } from "@/components/team-review";
import { patientAge, visitToday } from "@/lib/anamnesis/visit-details";
import { formatBirthAndAge } from "@/lib/appointment-share";
import { CalendarClock, CalendarPlus, MapPin, UserCog } from "lucide-react";
import { missingPhotoDate, updatePhotoDate } from "@/lib/anamnesis/photo-gallery";
import { photoConsentError } from "@/lib/anamnesis/photo-policy";
import { PhotoGallery } from "@/components/anamnesis/photo-gallery";
import { PatientBilanDates } from "@/components/patient-bilan-dates";
import { TeamAppointmentEditor } from "@/components/team-appointment-editor";
import { PractitionerField } from '@/components/practitioner-field';
import { TeamPurgePatientDossier } from "@/components/team-purge-booking";
import { formatUserErrorMessage } from "@/lib/user-error-message";

const steps = ["Identité", "RDV", "Dossier médical", "Bilan podologique", "Facturation", "Avis"] as const;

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
  const exportPdf = useServerFn(exportClinicalPdf);
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);
  const [practitionerView, setPractitionerView] = useState(false);
  useEffect(() => { setPractitionerView(Boolean(sessionStorage.getItem("ocdp-practitioner-view"))); }, []);
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!active || !data.user) return;
      const r = await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
      if (active) setIsAdmin(Boolean(r.data));
    });
    return () => { active = false; };
  }, []);
  const [visitIndex, setVisitIndex] = useState(0);
  const [pastDate, setPastDate] = useState(visitToday());
  const [chooseVisit, setChooseVisit] = useState(false);
  const [paymentVersion, setPaymentVersion] = useState(0);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [version, setVersion] = useState(0);
  const [step, setStep] = useState(0);
  const hash=useLocation({select:l=>l.hash});
  const appliedHash=useRef('');
  useEffect(()=>{
    if(appliedHash.current===hash)return;
    if(hash==='rdv'&&patient){appliedHash.current=hash;setStep(1);return;}
    const id=hash.replace("bilan-","");
    if(hash.startsWith("bilan-")&&patient){const i=patient.visits.findIndex(v=>v.id===id);if(i>=0){appliedHash.current=hash;setVisitIndex(i);setStep(3);}}
  },[hash,patient]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [newRdv, setNewRdv] = useState(false);
  const [editSection, setEditSection] = useState<null | 'datetime' | 'practitioner' | 'address'>(null);
  const rdvPanelRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (newRdv || editSection) rdvPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [newRdv, editSection]);
  const [reload, setReload] = useState(0);
  const [assigned, setAssigned] = useState('');
  const [bookingMeta, setBookingMeta] = useState<{ address: string; location: 'cabinet' | 'domicile'; startsAt: string } | null>(null);
  const [pendingStep, setPendingStep] = useState<number | null>(null);
  const [legacyFolders, setLegacyFolders] = useState<{ id: string; name: string }[]>([]);
  const [linkingFolderId, setLinkingFolderId] = useState('');
  useEffect(() => {
    let active = true;
    load({ data: { bookingId } }).then(async ({ booking: b, record, legacyFolders: folders }) => {
      if (!active) return;
      const defaultVisit: Visit = {
        ...newVisit(),
        id: b.id,
        date: b.starts_at ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(b.starts_at)) : visitToday(),
        praticienne: b.practitioner === "Peggy" || b.practitioner === "Lucie" || b.practitioner === "Sophie" ? b.practitioner : "",
        lieu: b.location === "domicile" ? "Domicile" : "Cabinet",
        motif: b.care,
      };
      const loaded = record ? migratePatient(record.dossier as unknown as Patient) : { ...newPatient(), id: b.id, nom: b.last_name, prenom: b.first_name, naissance: b.birth_date, adresse: b.address, tel: b.phone, email: b.email ?? "", visits: [defaultVisit] };
      const p = loaded.visits.length ? loaded : { ...loaded, visits: [defaultVisit] };
      if (!p.referral) { const ref = await supabase.from("bookings").select("referral,referral_other").eq("id", bookingId).maybeSingle(); const choice = referralChoice(ref.data?.referral); if (choice) { p.referral = choice; p.referralOther = ref.data?.referral_other ?? ""; } }
      const hydrated = await loadClinicalPhotos(p);
      if (active) {
        setPatient(hydrated);
        setVersion(record?.version ?? 0);
        setAssigned(b.practitioner);
        setBookingMeta({ address: b.address ?? '', location: b.location === 'domicile' ? 'domicile' : 'cabinet', startsAt: b.starts_at });
        setLegacyFolders(folders ?? []);
      }
    }).catch(e => { if (active) setError(formatUserErrorMessage(e, "Chargement impossible.")); });
    return () => { active = false; };
  }, [bookingId, load, reload]);
  const linkLegacyFolder = async (folderId: string) => {
    setLinkingFolderId(folderId); setError(""); setNotice("");
    try {
      const { record } = await load({ data: { bookingId, chosenFolderId: folderId } });
      if (record) {
        const hydrated = await loadClinicalPhotos(migratePatient(record.dossier as unknown as Patient));
        setPatient(hydrated);
        setVersion(record.version);
      }
      setLegacyFolders([]);
      setNotice("Ancien dossier Drive rattaché à cette fiche.");
    } catch (e) {
      setError(formatUserErrorMessage(e, "Rattachement impossible."));
    } finally {
      setLinkingFolderId("");
    }
  };
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const update = (next: Patient) => { setPatient(next); setDirty(true); setNotice(""); };
  if (!patient) return <div className="grid gap-4"><p role={error ? "alert" : undefined}>{error || "Chargement de la fiche…"}</p><Link to="/outils">Retour aux outils</Link></div>;
  const saveNow = async () => {
    if (!patient) return false;
    const consentErr = photoConsentError(patient.visits);
    if (consentErr) { setError(consentErr); setStep(3); return false; }
    if (missingPhotoDate(patient.visits)) { setError('Veuillez renseigner la date de prise de chaque nouvelle photo.'); setStep(3); return false; }
    const clawError = clawLocalisationError(patient.visits);
    if (clawError) { setError(clawError); setStep(3); return false; }
    setBusy(true); setError("");
    try { const stored = await storeClinicalPhotos(patient, bookingId); const result = await save({ data: { bookingId, version, dossier: stored } }); setPatient(await loadClinicalPhotos(stored)); setVersion(result.version); setDirty(false); setNotice(!result.contactsSynced ? "Fiche enregistrée. Rechargez-la pour vérifier la reprise des coordonnées sur le rendez-vous." : result.driveArchived ? "Fiche enregistrée et archivée dans Google Drive." : "Fiche enregistrée. La copie Google Drive sera réessayée à la prochaine ouverture ou sauvegarde."); return true; }
    catch (e) { setError(formatUserErrorMessage(e, "Enregistrement impossible.")); return false; }
    finally { setBusy(false); }
  };
  const goStep = (n: number) => { if (n === step) return; if (dirty) { setPendingStep(n); return; } setStep(n); window.scrollTo({ top: 0 }); };
  const visit = patient.visits[visitIndex];
  if (!visit) return <p role="alert">Cette fiche ne contient pas de consultation.</p>;
  const set = <K extends keyof Patient>(key: K, value: Patient[K]) => { setPatient(current => current ? { ...current, [key]: value } : current); setDirty(true); setNotice(""); };
  const setV = <K extends keyof Visit>(key: K, value: Visit[K]) => { setPatient(current => current ? { ...current, visits:current.visits.map((v,i)=>i===visitIndex?{...v,[key]:value}:v) } : current); setDirty(true); setNotice(''); };
  return <div className="anamnesis-shell grid gap-5 mt-6">
    <div className="anamnesis-patient-name flex flex-wrap items-center gap-3"><h2 className="mr-auto">{patient.nom.toUpperCase()} {patient.prenom}{formatBirthAndAge(patient.naissance) ? <small>Né(e) le {formatBirthAndAge(patient.naissance)}</small> : null}</h2>{step === 2 && <Button variant={sharing ? "medical" : "medicalOutline"} aria-expanded={sharing} onClick={() => setSharing(v => !v)}>Partage du dossier</Button>}<Button asChild variant="medicalOutline"><Link to="/outils">Retour aux rendez-vous</Link></Button></div>
    {legacyFolders.length > 0 && (
      <aside className="grid gap-2 rounded-lg border border-border bg-secondary/40 p-3 text-sm" aria-label="Anciens dossiers Drive disponibles">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong>{legacyFolders.length > 1 ? `Anciens dossiers Drive trouvés (${legacyFolders.length})` : "Ancien dossier Drive trouvé"}</strong>
          <Button type="button" variant="ghost" size="sm" onClick={() => setLegacyFolders([])}>Ignorer</Button>
        </div>
        <p className="text-muted-foreground">La fiche active est prête : vous pouvez continuer le soin et les photos normalement, ou choisir un ancien dossier Drive à rattacher :</p>
        <div className="flex flex-wrap gap-2">
          {legacyFolders.map((folder, idx) => {
            const hasSameName = legacyFolders.filter(f => f.name === folder.name).length > 1;
            const label = hasSameName ? `${folder.name} (${idx + 1})` : folder.name;
            return (
              <Button key={folder.id} type="button" variant="medicalOutline" size="sm" disabled={Boolean(linkingFolderId)} onClick={() => void linkLegacyFolder(folder.id)}>
                {linkingFolderId === folder.id ? "Rattachement…" : `Rattacher : ${label}`}
              </Button>
            );
          })}
        </div>
      </aside>
    )}
    {patient.allergie && <p className="text-destructive font-semibold">ALLERGIE : {patient.allergieDetail || "à préciser"}</p>}
    {patient.visits.some(v=>v.id.startsWith('drive-visit-'))&&<details className="anamnesis-fold" open><summary>Visites antérieures ({patient.visits.filter(v=>v.id.startsWith('drive-visit-')).length})</summary><div className="grid gap-4 py-3">{patient.visits.filter(v=>v.id.startsWith('drive-visit-')).map(v=><div key={v.id} className="grid gap-2 border-b border-border pb-3"><strong>{new Date(`${v.date}T12:00:00`).toLocaleDateString('fr-BE')}</strong>{v.notes&&<p className="whitespace-pre-wrap text-sm">{v.notes}</p>}{v.photosAvant.length>0?<div className="grid grid-cols-3 sm:grid-cols-4 gap-2">{v.photosAvant.map(ph=>ph.data?<a key={ph.id} href={ph.data} target="_blank" rel="noopener noreferrer"><img src={ph.data} alt={`Photo du ${new Date(`${v.date}T12:00:00`).toLocaleDateString('fr-BE')}`} className="aspect-square w-full rounded-md object-cover" loading="lazy"/></a>:null)}</div>:<p className="text-sm text-muted-foreground">Aucune photo pour cette visite.</p>}</div>)}</div></details>}
    {patient.visits.some(v=>v.id.startsWith('drive-')&&!v.id.startsWith('drive-visit-'))&&<details className="anamnesis-fold"><summary>Anamnèse antérieure · informations conservées</summary>{patient.visits.filter(v=>v.id.startsWith('drive-')&&!v.id.startsWith('drive-visit-')).map(v=><div key={v.id} className="whitespace-pre-wrap text-sm py-3">{v.anamnese}</div>)}{patient.docs?.map(d=><p key={d.id}><a className="text-primary underline" href={d.link} target="_blank" rel="noopener noreferrer">{d.name} · document original et photos</a></p>)}</details>}
    <nav className="anamnesis-steps" aria-label="Étapes de l’anamnèse">{steps.map((label, i) => <Button key={label} variant={step === i ? "medical" : "medicalOutline"} aria-current={step === i ? "step" : undefined} className={`anamnesis-step-${i + 1}`} onClick={() => goStep(i)}><span className="anamnesis-step-number">{i + 1}</span>{label}</Button>)}</nav>
    {step === 0 && <p className="font-semibold">Praticienne du rendez-vous : {assigned}</p>}
    <div className="grid gap-5">{step === 0 && <><IdentityStep p={patient} set={set} /><div className="flex flex-wrap gap-2">{patient.tel && <Button asChild variant="medicalOutline"><a href={`tel:${patient.tel.replace(/\s/g, "")}`}>Appeler</a></Button>}</div></>}{step === 1 && <section className="grid gap-4" aria-label="Gestion du rendez-vous">
      <div className="rdv-summary-card">
        <p className="font-semibold">Praticienne du rendez-vous : {assigned}</p>
        {bookingMeta?.startsAt && <p className="text-sm text-muted-foreground">{new Date(bookingMeta.startsAt).toLocaleString("fr-BE", { timeZone: "Europe/Brussels", weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })} · {bookingMeta.location === "domicile" ? (bookingMeta.address || "À domicile") : "Au cabinet (Eeuwfeestlaan 6, 1860 Meise)"}</p>}
      </div>
      <div className="rdv-action-grid has-four" role="group" aria-label="Actions sur le rendez-vous">
        <button type="button" className="rdv-action-btn" aria-pressed={editSection === "datetime"} disabled={dirty} onClick={() => { setNewRdv(false); setEditSection(v => v === "datetime" ? null : "datetime"); }}>
          <CalendarClock className="size-4 shrink-0" /><span>Modifier date &amp; h</span>
        </button>
        <button type="button" className="rdv-action-btn" aria-pressed={editSection === "practitioner"} disabled={dirty} onClick={() => { setNewRdv(false); setEditSection(v => v === "practitioner" ? null : "practitioner"); }}>
          <UserCog className="size-4 shrink-0" /><span>Modifier praticienne</span>
        </button>
        <button type="button" className="rdv-action-btn" aria-pressed={editSection === "address"} disabled={dirty} onClick={() => { setNewRdv(false); setEditSection(v => v === "address" ? null : "address"); }}>
          <MapPin className="size-4 shrink-0" /><span>Modifier adresse RDV</span>
        </button>
        <button type="button" className="rdv-action-btn" aria-pressed={newRdv} onClick={() => { setEditSection(null); setNewRdv(v => !v); }}>
          <CalendarPlus className="size-4 shrink-0" /><span>{newRdv ? "Fermer" : "Créer New RDV"}</span>
        </button>
      </div>
      {dirty && <p className="text-xs text-muted-foreground">Enregistrez d’abord la fiche avant de modifier ce rendez-vous.</p>}
      {editSection && <section ref={rdvPanelRef} className="grid gap-3 rounded-lg border border-border p-3"><TeamAppointmentEditor key={`${bookingId}-${editSection}`} bookingId={bookingId} adminView={isAdmin && !practitionerView} focusSection={editSection} onSaved={(info) => { if(info){setAssigned(info.practitioner);const [day,time]=info.starts.split("T");if(day&&time)setBookingMeta(previous=>previous?{...previous,startsAt:new Date(brusselsToUtc(day,timeToMinutes(time))).toISOString()}:previous);} if (!isAdmin && info?.practitioner && assigned && info.practitioner.toLowerCase() !== assigned.toLowerCase()) { setAssigned(info.practitioner); setEditSection(null); setNotice(`Rendez-vous attribué à ${info.practitioner}. Ce dossier est désormais rattaché à son agenda.`); return; } setReload(v => v + 1); }} /></section>}
      {newRdv && <section ref={rdvPanelRef} className="grid gap-3 rounded-lg border border-border p-3"><h3 className="text-xl font-semibold">Proposer un prochain rendez-vous</h3><FutureAppointments render={(key, onSaved) => <TeamAppointmentEditor key={key} patient={{ firstName: patient.prenom, lastName: patient.nom, birthDate: patient.naissance, phone: patient.tel, email: patient.email, address: patient.adresse, street: patient.adresse, postalCode: patient.cp ?? "", city: patient.commune ?? "", accessNotes: patient.adresseInfo ?? "", bookingAddress: bookingMeta?.address ?? "", location: bookingMeta?.location ?? (visit.lieu === "Domicile" ? "domicile" : "cabinet") }} initialPractitioner={assigned === "Peggy" || assigned === "Lucie" || assigned === "Sophie" ? assigned : visit.praticienne === "Peggy" || visit.praticienne === "Lucie" || visit.praticienne === "Sophie" ? visit.praticienne : undefined} adminView={isAdmin} onSaved={onSaved} />} /></section>}
      <AppointmentHistory key={reload} p={patient} /><PatientActionHistory bookingId={bookingId} revision={reload} />
    </section>}{step === 2 && <>{sharing && <ClinicalSharing bookingId={bookingId} />}<HistoryStep p={patient} set={set} /></>}{step === 3 && <div className="grid gap-4"><PatientBilanDates patient={patient} bookingId={bookingId}/><div className="anamnesis-visit-dates flex flex-wrap gap-2">{patient.visits.map((v, i) => ({ v, i })).sort((a, b) => b.v.date.localeCompare(a.v.date)).map(({ v, i }) => <Button key={v.id} variant={i === visitIndex ? "medical" : "medicalOutline"} onClick={() => setVisitIndex(i)}>{new Date(`${v.date}T12:00:00`).toLocaleDateString("fr-BE")}</Button>)}</div><div className="flex flex-wrap items-center gap-3"><h3 className="text-xl font-semibold">{new Date(`${visit.date}T12:00:00`).toLocaleDateString('fr-BE')}</h3><Button variant="medicalOutline" disabled={busy||dirty} onClick={async()=>{setBusy(true);try{const r=await exportPdf({data:{bookingId,email:false,visitId:visit.id}});window.open(r.url,'_blank','noopener,noreferrer');}catch(e){setError(formatUserErrorMessage(e,'Export impossible.'));}finally{setBusy(false);}}}>PDF du bilan de cette date</Button><Button variant="medicalOutline" onClick={() => setChooseVisit(v => !v)}><CalendarPlus />Visite antérieure</Button></div>
      {chooseVisit && <section className="grid gap-3 border-b border-border pb-4"><label className="grid gap-2">Choisir une visite<select className="input" value={visitIndex} onChange={e => setVisitIndex(Number(e.target.value))}>{patient.visits.map((v, i) => <option key={v.id} value={i}>{v.date}</option>)}</select></label><label className="grid gap-2">Date de la visite antérieure<input type="date" className="input" max={visitToday()} value={pastDate} onChange={e => setPastDate(e.target.value)} /></label><Button variant="medical" disabled={!pastDate || pastDate > visitToday()} onClick={() => { const existing = patient.visits.findIndex(v => v.date === pastDate); if (existing >= 0) setVisitIndex(existing); else { update({ ...patient, visits: [...patient.visits, { ...newVisit(), date: pastDate, praticienne: visit.praticienne, lieu: visit.lieu }] }); setVisitIndex(patient.visits.length); } setChooseVisit(false); }}>Compléter cette visite</Button></section>}
      <PractitionerField label={`Praticienne ayant pris en charge le patient le ${new Date(`${visit.date}T12:00:00`).toLocaleDateString('fr-BE')}`} value={visit.praticienne} editable onChange={name=>setV('praticienne',name)}/>
      <ConsultStep v={visit} setV={setV} />
      <PodologySections key={visit.id} v={visit} setV={setV} bookingId={bookingId} defaultPractitioner={assigned} />
      <PhotoGallery visits={patient.visits} onDateChange={(visitId, photoId, date) => update({ ...patient, visits: updatePhotoDate(patient.visits, visitId, photoId, date) })} />
    </div>}{step === 4 && <><PatientCheckout bookingId={bookingId} practitioner={visit.praticienne || assigned} location={visit.lieu === 'Domicile' ? 'domicile' : 'cabinet'} onSaved={() => setPaymentVersion(v => v + 1)} /><PatientPaymentHistory patient={patient} refreshKey={paymentVersion} /></>}{step === 5 && <TeamReview onClose={() => goStep(0)} />}</div>
    {step < steps.length - 1 && <div className="flex justify-between gap-3"><Button variant="medicalOutline" disabled={step === 0} onClick={() => goStep(step - 1)}>← Précédent</Button><Button variant="medicalOutline" onClick={() => goStep(step + 1)}>Suivant : {steps[step + 1]} →</Button></div>}
    {error && <p role="alert" className="text-destructive">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className="anamnesis-savebar"><Button variant="medical" size="lg" className="anamnesis-save-button" disabled={busy || !dirty} onClick={() => void saveNow()}>{busy ? "Enregistrement…" : "Enregistrer la fiche"}</Button><p className="self-center text-sm">{dirty ? "Modifications non enregistrées." : "Fiche à jour."}</p></div>
    {pendingStep !== null && <div className="anamnesis-reminder" role="dialog" aria-modal="true" aria-label="Rappel d’enregistrement"><div><p className="font-semibold">Vous n’avez pas encore enregistré la fiche.</p><p className="text-sm">Voulez-vous enregistrer avant de continuer ?</p><div className="flex flex-wrap gap-2 mt-3"><Button variant="medical" onClick={async () => { const n = pendingStep; if (await saveNow()) { setPendingStep(null); setStep(n); window.scrollTo({ top: 0 }); } }}>Enregistrer et continuer</Button><Button variant="medicalOutline" onClick={() => { const n = pendingStep; setPendingStep(null); setStep(n); window.scrollTo({ top: 0 }); }}>Continuer sans enregistrer</Button></div></div></div>}
    {isAdmin && !practitionerView && <div className="border-t border-border pt-4"><TeamPurgePatientDossier bookingId={bookingId} patientName={`${patient.nom.toUpperCase()} ${patient.prenom}`} adminView onDone={() => void navigate({ to: "/admin" })} /></div>}

  </div>;
}
function FutureAppointments({ render }: { render: (key: number, onSaved: (info?: { starts: string; practitioner: string }) => void) => ReactNode }) {
  const [saved, setSaved] = useState<{ starts: string; practitioner: string }[]>([]);
  const [key, setKey] = useState(0);
  return <div className="grid gap-3">
    {saved.length > 0 && <div className="rounded-lg border p-3"><p className="font-semibold">Rendez-vous planifiés ({saved.length})</p><ul className="text-sm">{saved.map((a, i) => <li key={i}>{new Date(`${a.starts}:00`).toLocaleString("fr-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} · {a.practitioner}</li>)}</ul></div>}
    {render(key, (info) => { if (info) setSaved((l) => [...l, info]); })}
    <p className="text-sm">Pour planifier plusieurs mois (6 mois, un an), enregistrez une date puis touchez « Ajouter une autre date ». Vous pouvez choisir « À partir du » pour chercher plus loin.</p>
    <Button type="button" variant="medicalOutline" onClick={() => setKey((k) => k + 1)}><CalendarPlus/>Ajouter une autre date</Button>
  </div>;
}

function AppointmentHistory({ p }: { p: Patient }) {
  const [rows, setRows] = useState<{ id: string; starts_at: string; practitioner: string; status: string; location: string }[] | null>(null);
  useEffect(() => { void supabase.from("bookings").select("id,starts_at,practitioner,status,location").is("purged_at", null).ilike("last_name", p.nom).ilike("first_name", p.prenom).eq("birth_date", p.naissance).order("starts_at", { ascending: false }).then(({ data }) => setRows((data ?? []) as never)); }, [p.nom, p.prenom, p.naissance]);
  if (!rows) return <p role="status">Chargement des rendez-vous…</p>;
  const now = Date.now();
  const list = (items: typeof rows, title: string) => <section className="grid gap-2"><h3 className="text-xl font-semibold">{title} ({items.length})</h3>{items.length === 0 ? <p className="text-sm text-muted-foreground">Aucun.</p> : <ul className="grid gap-2">{items.map(r => <li key={r.id} className={`rounded-lg border p-3 ${r.status === "cancelled" ? "opacity-50" : ""}`}><Link to="/anamnese/$bookingId" params={{ bookingId: r.id }} className="font-semibold text-primary underline">{new Date(r.starts_at).toLocaleString("fr-BE", { timeZone: "Europe/Brussels", weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</Link> · {r.practitioner} · {r.location === "domicile" ? "Domicile" : "Cabinet"}{r.status === "cancelled" ? " · annulé" : ""}</li>)}</ul>}</section>;
  return <div className="grid gap-5">{list([...rows.filter(r => new Date(r.starts_at).getTime() >= now)].reverse(), "Rendez-vous à venir")}{list(rows.filter(r => new Date(r.starts_at).getTime() < now), "Rendez-vous passés")}</div>;
}
