import { createFileRoute, Link } from "@tanstack/react-router";
import { AddressSuggest } from "@/components/address-suggest";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PRIVACY_NOTICE, pageMeta } from "@/lib/site-content";
import { createBooking, getOpenWeekdays, getSlots } from "@/lib/booking.functions";
import {
  BASE_CARE,
  consultationReasons,
  appointmentDuration,
  formatTime,
  parseYmd,
  patientPractitioners,
  practitioners,
  referralOptions,
  upcomingDates,
  type PractitionerId,
} from "@/lib/booking-rules";
import { bookingSchema, missingBookingFields } from "@/lib/booking-schema";
import { bookingDatePage } from "@/lib/booking-date-pages";
import { canSearchAvailability } from "@/lib/booking-flow";
import { firstAvailable, nextAlternatives } from "@/lib/next-availability";
import { sectorForCode } from "@/lib/home-sectors";
import { requiresDeposit } from "@/lib/cabinet-policy";
import { citiesForPostalCode } from "@/lib/postal-codes";
import { CoverageMap } from "@/components/coverage-map";
import { isOnlinePostalCode, isPhoneOnlyPostalCode } from "@/lib/postal-zones";

export const Route = createFileRoute("/rendez-vous")({
  staticData: { sitemap: true },
  head: () =>
    pageMeta(
      "Prendre rendez-vous en ligne — Ô Cœur du Pied",
      "Réservez votre soin de pédicure médicale spécialisée en ligne : choisissez votre praticienne et un créneau libre, au cabinet à Meise ou à domicile.", undefined, "/rendez-vous"
    ),
  component: Booking,
});

const dayFmt = new Intl.DateTimeFormat("fr-BE", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function Booking() {
  const fetchSlots = useServerFn(getSlots);
  const fetchWeekdays = useServerFn(getOpenWeekdays);
  const book = useServerFn(createBooking);

  const [location, setLocation] = useState<"cabinet" | "domicile">("cabinet");
  const [reasons, setReasons] = useState<string[]>(["generale"]);
  const [practitioner, setPractitioner] = useState<PractitionerId | null>(null);
  const [assigned, setAssigned] = useState<PractitionerId | null>(null);
  const [choices, setChoices] = useState<{start: number; practitioner: PractitionerId}[]>([]);
  const [openDays, setOpenDays] = useState<number[] | null>(null);
  const [datePage, setDatePage] = useState(0);
  const [dayChoices, setDayChoices] = useState<Record<string, {choices: {start:number; practitioner:PractitionerId}[]; error:string|null}>>({});
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<number[] | null>(null);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    birthDate: "",
    street: "",
    postalCode: "",
    city: "",
    phone: "",
    email: "",
    referral: "",
    referralOther: "",
    reasonOther: "",
    notes: "",
  });
  const [step, setStep] = useState(1);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const stepTopRef = useRef<HTMLFieldSetElement | null>(null);
  const didMount = useRef(false);
  const [searchingFirst, setSearchingFirst] = useState(false);
  const pendingStart = useRef<{ start: number; practitioner: PractitionerId } | null>(null);
  const [firstMessage, setFirstMessage] = useState<string | null>(null);
  const [alternatives, setAlternatives] = useState<{ start: number; practitioner: PractitionerId }[]>([]);
  const [unavailableAfter, setUnavailableAfter] = useState<number | null>(null);
  const [searchingAlternatives, setSearchingAlternatives] = useState(false);
  const [alternativeError, setAlternativeError] = useState<string | null>(null);

  const searchGeneration = useRef(0);
  const detectedSector = location === 'domicile' ? sectorForCode(form.postalCode) : undefined;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loc = params.get("location");
    const cp = params.get("postalCode") ?? "";
    const cityParam = params.get("city") ?? "";
    const dayParam = params.get("date");
    const startParam = Number(params.get("start") ?? "");
    const pracParam = params.get("practitioner");
    if (loc === "domicile") {
      setLocation("domicile");
      if (cp) {
        setForm((p) => ({ ...p, postalCode: cp.slice(0, 4), city: cityParam || citiesForPostalCode(cp.slice(0, 4))[0] || p.city }));
      }
    }
    if (dayParam && Number.isFinite(startParam) && startParam > 0 && (pracParam === "lucie" || pracParam === "peggy")) {
      pendingStart.current = { start: startParam, practitioner: pracParam };
      setDate(dayParam);
      setStart(startParam);
      setAssigned(pracParam);
      setPractitioner(pracParam);
    }
  }, []);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    window.scrollTo({ top: 0, behavior: "auto" });
    stepTopRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }, [step, done]);
  async function findFirstAvailable(after = Date.now()) {
    const generation = ++searchGeneration.current;
    setSearchingFirst(true); setFirstMessage(null);
    try {
      const found = await firstAvailable(dates.map(d => d.date), after, async day => {
        if (generation !== searchGeneration.current) return [];
        const result = await fetchSlots({ data: { date: day, practitioner, location, postalCode: form.postalCode } });
        if (result.error) throw new Error(result.error);
        return result.choices;
      });
      if (generation !== searchGeneration.current) return;
      if (found) {
        pendingStart.current = found.choice;
        setAssigned(found.choice.practitioner);
        setStart(found.choice.start); setDate(found.date);
        setFirstMessage(`Prochaine disponibilité : ${new Date(found.choice.start).toLocaleString('fr-BE', {timeZone:'Europe/Brussels'})}.`);
      } else setFirstMessage("Aucun créneau libre en ligne pour le moment. Appelez le 0476 79 43 09.");
    } catch { if (generation === searchGeneration.current) setFirstMessage('Les disponibilités ne peuvent pas être vérifiées pour le moment.'); }
    finally { if (generation === searchGeneration.current) setSearchingFirst(false); }
  }

  useEffect(() => {
    fetchWeekdays()
      .then(setOpenDays)
      .catch(() => setOpenDays([1, 2, 3, 4, 5]));
  }, [fetchWeekdays]);
  const dates = useMemo(
    () => (openDays ? upcomingDates(Date.now()).filter((d) => d.weekday !== 0 && openDays.includes(d.weekday)) : []),
    [openDays],
  );

  const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());
  const visibleDates = useMemo(() => bookingDatePage(dates, today, datePage), [dates, today, datePage]);
  useEffect(() => {
    if (step !== 2) return;
    let live = true;
    setDayChoices({});
    void Promise.all(visibleDates.map(async d => {
      try {
        const result = await fetchSlots({data:{date:d.date,practitioner,location,postalCode:form.postalCode}});
        if (live) setDayChoices(previous => ({...previous,[d.date]:{choices:result.choices,error:result.error}}));
      } catch { if (live) setDayChoices(previous => ({...previous,[d.date]:{choices:[],error:'Disponibilités indisponibles. Réessayez.'}})); }
    }));
    return () => {live=false;};
  }, [visibleDates, step, practitioner, location, form.postalCode, fetchSlots]);

  useEffect(() => {
    setStart(null);
    setAssigned(null);
    setChoices([]);
    if (!date) {
      setSlots(null);
      return;
    }
    let live = true;
    setSlots(null);
    setSlotError(null);
    fetchSlots({ data: { date, practitioner, location, postalCode: form.postalCode } })
      .then((r) => {
        if (live) {
          setSlots(r.slots);
          setChoices(r.choices);
          setSlotError(r.error);
          const pending = pendingStart.current;
          pendingStart.current = null;
          if (pending && r.choices.some(c => c.start === pending.start && c.practitioner === pending.practitioner)) { setStart(pending.start); setAssigned(pending.practitioner); }
        }
      })
      .catch(() => {
        if (live) {
          setSlots([]);
          setSlotError("Les disponibilités sont indisponibles pour le moment.");
        }
      });
    return () => {
      live = false;
    };
  }, [practitioner, date, location, form.postalCode, fetchSlots]);

  useEffect(() => {
    ++searchGeneration.current;
    setSearchingFirst(false);
    if (step !== 2 || !canSearchAvailability(location,form) || (location === 'domicile' && !detectedSector) || !dates.length) return;
    const timer = setTimeout(() => void findFirstAvailable(), 500);
    return () => { clearTimeout(timer); ++searchGeneration.current; };
  }, [location, form.postalCode, form.street, form.city, practitioner, dates, step]);

  useEffect(() => {
    let live = true;
    setAlternatives([]);
    setAlternativeError(null);
    setSearchingAlternatives(false);
    if (step !== 2 || !date || slots === null || slotError || (choices.length > 0 && unavailableAfter === null)) return;
    const after = Math.max(Date.now(), unavailableAfter ?? Date.parse(`${date}T00:00:00+01:00`));
    setSearchingAlternatives(true);
    void nextAlternatives(dates.map(d => d.date).filter(day => day >= date), after, async day => {
      if (!live) return [];
      const result = await fetchSlots({ data: { date: day, practitioner, location, postalCode: form.postalCode } });
      if (result.error) throw new Error(result.error);
      return result.choices;
    }).then(found => { if (live) setAlternatives(found); })
      .catch(() => { if (live) setAlternativeError('Les disponibilités ne peuvent pas être vérifiées. Réessayez dans un instant.'); })
      .finally(() => { if (live) setSearchingAlternatives(false); });
    return () => { live = false; };
  }, [step, date, slots, choices, slotError, unavailableAfter, practitioner, location, form.postalCode, dates, fetchSlots]);

  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      setForm((previous) =>
        k === "postalCode"
          ? { ...previous, postalCode: value, city: citiesForPostalCode(value)[0] ?? "" }
          : { ...previous, [k]: value },
      );
    };
  const missing = missingBookingFields({
    ...form,
    acceptTerms: true,
    practitioner: assigned ?? practitioner,
    location,
    reasons,
    date,
    start,
  });
  const complete = missing.length === 0 && bookingSchema.safeParse({
    ...form,
    acceptTerms: true,
    practitioner: assigned ?? practitioner,
    location,
    reasons,
    date,
    start,
  }).success;

  function handleOpenTerms(e: React.FormEvent) {
    e.preventDefault();
    setTriedSubmit(true);
    const selected = assigned ?? practitioner;
    if (!complete || !selected || start === null || !date) {
      setError(
        missing.length
          ? `Veuillez compléter les informations suivantes avant de valider : ${missing.join(", ")}.`
          : "Certaines informations obligatoires sont incomplètes ou invalides.",
      );
      return;
    }
    setError(null);
    setTermsOpen(true);
  }

  async function confirmBooking() {
    const selected = assigned ?? practitioner;
    if (!acceptTerms || !complete || !selected || start === null || !date) return;
    setSending(true);
    setError(null);
    try {
      const r = await book({
        data: {
          ...form,
          acceptTerms: true,
          practitioner: selected,
          location,
          reasons,
          date,
          start,
          referral: form.referral as (typeof referralOptions)[number] | "",
        },
      });
      if (r.ok) {
        setTermsOpen(false);
        setDone(r.summary);
      } else {
        setTermsOpen(false);
        setError(r.error);
        setStep(2);
        setStart(null);
        const refreshed = await fetchSlots({ data: { date, practitioner, location, postalCode: form.postalCode } });
        setSlots(refreshed.slots);
        setChoices(refreshed.choices);
        setSlotError(refreshed.error);
        if (/créneau|horaire/.test(r.error)) setUnavailableAfter(start);
      }
    } catch {
      setTermsOpen(false);
      setError("Le rendez-vous n’a pas pu être confirmé. Réessayez ou contactez le cabinet.");
    }
    setSending(false);
  }

  if (done)
    return (
      <main>
        <section className="page-intro">
          <div className="site-width">
            <p className="eyebrow">Rendez-vous confirmé</p>
            <h1>Merci, c’est noté.</h1>
            <p className="section-description">
              Nous vous avons envoyé un mail de confirmation pour votre rendez-vous du{" "}
              <strong>{done}</strong>. Besoin de modifier ou d’annuler ce rendez-vous ? Veuillez
              suivre les instructions renseignées dans le mail que nous vous avons envoyé.
            </p>
            <p className="section-description">
              Pensez également à vérifier vos courriers indésirables. Une question ? Appelez-nous au{" "}
              <a className="help-link" href="tel:+32476794309">
                0476 79 43 09
              </a>
              .
            </p>
          </div>
        </section>
      </main>
    );

  return (
    <main>
      <section className="page-intro">
        <div className="site-width">
          <p className="eyebrow">Rendez-vous en ligne</p>
          <h1>
            Prendre rendez-vous
          </h1>
          <p className="section-description">Au cabinet à Meise ou à votre domicile.</p>
        </div>
      </section>
      <form noValidate onSubmit={handleOpenTerms} className="site-width section-space booking-form">
        {step === 1 && <fieldset ref={stepTopRef} className="booking-step scroll-mt-24">
          <legend>{location === 'domicile' ? '1. Adresse du patient' : '1. Lieu du rendez-vous'}</legend>
          <div className="booking-choices">
            {(["cabinet", "domicile"] as const).map((l) => (
              <Button
                variant="medicalOutline"
                type="button"
                key={l}
                className="booking-chip"
                aria-pressed={location === l}
                onClick={() => setLocation(l)}
              >
                {l === "cabinet" ? "Au cabinet (Meise)" : "À domicile"}
              </Button>
            ))}
          </div>
<div className="booking-fields">            {location === 'domicile' && (
              <>
                {location === "domicile" && <p className="booking-hint wide">
                  <strong>Soin à domicile : 60 €. Les frais de parking éventuels sont à votre charge.</strong>{" "}
                  Indiquez dans les commentaires s’il est difficile de se garer dans votre rue.
                </p>}
                <label className="wide">
                  Adresse du patient (rue et numéro) *
                  <AddressSuggest value={form.street} onChange={(v) => setForm((p) => ({ ...p, street: v }))} onPick={(a) => setForm((p) => ({ ...p, street: a.street, postalCode: a.postalCode, city: a.city }))} />
                </label>
                <label>
                  Code postal *
                  <input required inputMode="numeric" pattern="[1-9][0-9]{3}" maxLength={4} value={form.postalCode} onChange={set("postalCode")} autoComplete="postal-code" />
                  {isPhoneOnlyPostalCode(form.postalCode) && (
                    <span role="alert">
                      La réservation en ligne n'est pas possible pour ce code postal. Merci d'appeler
                      le <a href="tel:+32476794309">0476 79 43 09</a>.
                    </span>
                  )}
                  {isOnlinePostalCode(form.postalCode) && (
                    <span>
                      Vous ne trouvez pas de créneau correspondant à vos souhaits ? Contactez-nous au{" "}
                      <a href="tel:+32476794309">0476 79 43 09</a> : notre agenda évolue quotidiennement.
                    </span>
                  )}
                </label>
                <label>
                  Commune *
                  <input required maxLength={100} value={form.city} onChange={set("city")} list="booking-cities" autoComplete="address-level2" />
                  <datalist id="booking-cities">
                    {citiesForPostalCode(form.postalCode).map((city) => (
                      <option key={city} value={city} />
                    ))}
                  </datalist>
                </label>
              </>
            )}
</div><Button type="button" variant="medical" disabled={!canSearchAvailability(location,form)} onClick={()=>setStep(2)}>Voir les disponibilités</Button></fieldset>}

        {step === 2 && <fieldset ref={stepTopRef} className="booking-step scroll-mt-24">
          <legend>2. Votre praticienne (facultatif)</legend>
          <div className="booking-choices">
            <Button variant="medicalOutline" type="button" className="booking-chip" aria-pressed={practitioner === null} onClick={() => { setPractitioner(null); setAssigned(null); }}>Sans préférence</Button>
            {patientPractitioners.map((p) => (
              <button
                type="button"
                key={p.id}
                className="slot-practitioner"
                data-tone={p.id}
                aria-pressed={practitioner === p.id}
                onClick={() => setPractitioner(p.id)}
              >
                {p.name}
              </button>
            ))}
          </div>
        </fieldset>}

        {step === 2 && <fieldset className="booking-step">
          <legend>Choisir un créneau</legend>
          {(
            <>
            <div className="help-actions">
              <Button
                type="button"
                variant="medical"
                onClick={() => void findFirstAvailable()}
                disabled={searchingFirst || dates.length === 0}
              >
                {searchingFirst ? <Loader2 className="animate-spin" /> : <CalendarCheck />}
                Première disponibilité
              </Button>
            </div>
            {detectedSector && <p className="booking-hint">{detectedSector.name}</p>}
            {firstMessage && <p className="booking-hint">{firstMessage}</p>}
            <div className="tt-legend" aria-label="Couleurs des praticiennes">
              <span className="tt-legend-item" data-tone="lucie">Lucie</span>
              <span className="tt-legend-item" data-tone="peggy">Peggy</span>
              <span className="tt-legend-item" data-tone="sophie">Sophie</span>
            </div>
            <div className="grid gap-4" aria-label="Dates et heures disponibles">
              <h3 className="font-semibold">{datePage === 0 ? 'Disponibilités des 7 prochains jours' : 'Autres disponibilités'}</h3>
              {visibleDates.map(d => {
                const [y,m,dd] = parseYmd(d.date);
                const result = dayChoices[d.date];
                return <section key={d.date} className="grid gap-2 border-b border-border pb-4">
                  <h4 className="font-semibold">{dayFmt.format(new Date(Date.UTC(y,m-1,dd)))}</h4>
                  {!result ? <p role="status" className="booking-hint">Recherche des heures disponibles…</p> : result.error ? <p role="alert" className="booking-error">{result.error}</p> : !result.choices.length ? <p className="booking-hint">Aucun créneau disponible.</p> : <div className="flex flex-wrap gap-2">{result.choices.map(choice => <button key={`${choice.start}-${choice.practitioner}`} type="button" className="slot-practitioner" data-tone={choice.practitioner} aria-pressed={start===choice.start && assigned===choice.practitioner} onClick={() => {
                    pendingStart.current = date===d.date ? null : choice;
                    setDate(d.date);setStart(choice.start);setAssigned(choice.practitioner);setUnavailableAfter(null);setError(null);
                  }}><span>{formatTime(choice.start)}</span><small>{practitioners.find(p=>p.id===choice.practitioner)?.name}</small></button>)}</div>}
                </section>;
              })}
              {!visibleDates.length && <p className="booking-hint">Aucune date ouverte sur cette période.</p>}
              <div className="flex flex-wrap gap-2">
                {datePage > 0 && <Button type="button" variant="medicalOutline" onClick={()=>setDatePage(p=>p-1)}>Dates précédentes</Button>}
                {bookingDatePage(dates,today,datePage+1).length > 0 && <Button type="button" variant="medical" onClick={()=>setDatePage(p=>p+1)}>Autres dates</Button>}
              </div>
            </div>
            {(unavailableAfter !== null || (date && slots !== null && !slotError && choices.length === 0)) && <div aria-live="polite" className="grid gap-3">
              {unavailableAfter !== null && <p role="alert" className="booking-error">Ce créneau n’est plus disponible.</p>}
              {searchingAlternatives && <p role="status"><Loader2 className="inline animate-spin" size={16} /> Recherche des prochaines disponibilités…</p>}
              {alternativeError && <p role="alert">{alternativeError}</p>}
              {!searchingAlternatives && !alternativeError && alternatives.length === 0 && <p>Aucune prochaine disponibilité vérifiée. Vous pouvez choisir une autre date ou praticienne.</p>}
              <div className="booking-slots">{alternatives.map(choice => <button type="button" className="slot-practitioner" data-tone={choice.practitioner} key={`${choice.start}-${choice.practitioner}`} onClick={() => {
                const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(choice.start);
                pendingStart.current = day === date ? null : choice;
                setDate(day); setStart(choice.start); setAssigned(choice.practitioner); setUnavailableAfter(null); setError(null);
              }}><span>{new Date(choice.start).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span><small>{practitioners.find(p => p.id === choice.practitioner)?.name}</small></button>)}</div>
            </div>}
            {start !== null && assigned && <p className="booking-hint">Votre soin sera assuré par <strong>{practitioners.find(p => p.id === assigned)?.name}</strong>.</p>}
            <p className="booking-hint">
              Vous ne trouvez pas de créneau correspondant à vos souhaits ?{" "}
              <a className="help-link" href="tel:+32476794309">
                contactez-nous au 0476 79 43 09
              </a>{" "}
              — notre agenda évolue quotidiennement. Pour un soin dans la journée même, à moins de 2 heures : c’est une urgence, merci d’appeler —{" "}
              ou{" "}
              <Link className="help-link" to="/discuter-avec-ia">
                posez votre question à notre aide en ligne
              </Link>
              .
            </p>
            </>
          )}
          <div className="flex gap-3"><Button variant="medicalOutline" type="button" onClick={()=>setStep(1)}>{location==='domicile'?'Adresse':'Lieu'}</Button><Button variant="medical" type="button" disabled={start===null || !assigned} onClick={()=>setStep(3)}>Continuer avec ce créneau</Button></div>
        </fieldset>}

        {step === 3 && <fieldset ref={stepTopRef} className="booking-step scroll-mt-24">
          <legend>3. Vos coordonnées</legend>
          <p className="booking-hint">
            {PRIVACY_NOTICE}{" "}
            <Link className="help-link" to="/confidentialite">
              Notre politique de confidentialité
            </Link>
            .
          </p>
          <div className="booking-fields">
            <label>
              Prénom *
              <input required maxLength={80} value={form.firstName} onChange={set("firstName")} autoComplete="given-name" />
            </label>
            <label>
              Nom *
              <input required maxLength={80} value={form.lastName} onChange={set("lastName")} autoComplete="family-name" />
            </label>
            <label>
              Téléphone *
              <input required type="tel" maxLength={20} value={form.phone} onChange={set("phone")} autoComplete="tel" />
            </label>
            <label>
              Adresse e-mail *
              <input required type="email" maxLength={255} value={form.email} onChange={set("email")} autoComplete="email" />
            </label>
            <label>
              Date de naissance *
              <input required type="date" value={form.birthDate} onChange={set("birthDate")} max={new Date().toISOString().slice(0, 10)} />
            </label>
            <label className="wide">
              Où avez-vous entendu parler de nous ? (facultatif)
              <select value={form.referral} onChange={set("referral")}>
                <option value="">Je préfère ne pas répondre</option>
                {referralOptions.map((o) => (
                  <option key={o} value={o}>
                    {o === "Autre" ? "Autre (précisez)" : o}
                  </option>
                ))}
              </select>
            </label>
            {form.referral === "Autre" && (
              <label className="wide">
                Précisez (facultatif)
                <input maxLength={200} value={form.referralOther} onChange={set("referralOther")} />
              </label>
            )}
            <label className="wide">
              Commentaires / instructions (facultatif)
              <textarea
                maxLength={1000}
                rows={3}
                value={form.notes}
                onChange={set("notes")}
                placeholder="Parking devant la maison, 2e étage sans ascenseur…"
              />
            </label>
          </div>
          <div className="grid gap-3 border-t border-border pt-4">
            <h3 className="font-semibold">Motif du soin *</h3>
            <p className="booking-hint">
              {BASE_CARE.label} —{" "}
              <strong>
                {location === "cabinet" ? "1 h 00" : "1 h 30"} réservée
                {location === "domicile" ? " (déplacement compris)" : ""}
              </strong>
              . « Consultation générale » est cochée par défaut ; vous pouvez cocher d’autres motifs ci-dessous.
            </p>
            <div className="booking-checks">
              {consultationReasons.map((x) => (
                <label key={x.id}>
                  <input
                    type="checkbox"
                    checked={reasons.includes(x.id)}
                    onChange={(e) =>
                      setReasons(
                        e.target.checked ? [...reasons, x.id] : reasons.filter((i) => i !== x.id),
                      )
                    }
                  />
                  {x.label}
                </label>
              ))}
            </div>
            {reasons.includes("autre") && (
              <div className="booking-fields">
                <label className="wide">
                  Précisez brièvement le motif *
                  <textarea
                    required
                    maxLength={300}
                    rows={2}
                    value={form.reasonOther}
                    onChange={set("reasonOther")}
                  />
                </label>
              </div>
            )}
          </div>
          {start !== null && requiresDeposit(start, Date.now()) && (
            <p className="booking-hint">
              L’acompte réel n’est pas encore activé : appelez le 0476 79 43 09 pour ce créneau.{" "}
              <Link to="/paiement" className="help-link">
                Essayer le paiement de 20 € (aucun rendez-vous créé)
              </Link>
              .
            </p>
          )}
          <Button type="submit" variant="medical" size="medical" disabled={sending}>
            {sending ? <Loader2 className="animate-spin" /> : <CalendarCheck />}Confirmer le
            rendez-vous
          </Button>
          {error ? (
            <p role="alert" className="booking-error">
              {error}
            </p>
          ) : triedSubmit && missing.length > 0 ? (
            <p role="alert" className="booking-error">
              Champs à compléter avant de confirmer : {missing.join(", ")}.
            </p>
          ) : !triedSubmit && !complete ? (
            <p className="booking-hint">
              Champs obligatoires restants : {missing.join(", ")}.
            </p>
          ) : null}
          <Button variant="medicalOutline" type="button" onClick={()=>setStep(2)}>Changer de créneau</Button>
        </fieldset>}
      </form>
      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent className="grid gap-4">
          <DialogTitle>Conditions d’annulation et règlement du cabinet</DialogTitle>
          <DialogDescription>
            Merci de lire et d’accepter nos conditions avant de valider définitivement votre rendez-vous.
          </DialogDescription>
          <div className="grid gap-2 text-sm">
            <p>
              Annulation à moins de 24 heures : <strong>25 €</strong>. Réservation à moins de 24
              heures : acompte obligatoire de <strong>20 €</strong>, conservé en cas de désistement
              le jour même, sans cumul avec les 25 €.
            </p>
            <p>
              Exonération possible sur justificatif médical valide envoyé à{" "}
              <a className="help-link" href="mailto:info.ocdp@gmail.com">info.ocdp@gmail.com</a> dans les 24 heures
              suivant l’annulation. À moins de 24 heures, appelez le cabinet au{" "}
              <a className="help-link" href="tel:+32476794309">0476 79 43 09</a> pour modifier votre
              rendez-vous.
            </p>
          </div>
          <label className="flex items-start gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
            />
            <span>
              J’ai lu et j’accepte le{" "}
              <Link className="help-link" to="/reglement" target="_blank" rel="noopener noreferrer">
                Règlement du cabinet &amp; CGV
              </Link>
              . *
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="medical"
              disabled={!acceptTerms || sending}
              onClick={() => void confirmBooking()}
            >
              {sending ? <Loader2 className="animate-spin" /> : <CalendarCheck />}
              Valider et confirmer mon rendez-vous
            </Button>
            <Button type="button" variant="medicalOutline" disabled={sending} onClick={() => setTermsOpen(false)}>
              Retour
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <CoverageMap />
    </main>
  );
}
