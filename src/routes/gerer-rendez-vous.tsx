import { ChangeReasonPicker } from "@/components/change-reason-picker";
import { PATIENT_CHANGE_REASONS } from "@/lib/change-reasons";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getManagedBooking, changeManagedBooking, getManagedSlots } from "@/lib/booking-management.functions";
import { formatDateLong, formatTime, upcomingDates } from "@/lib/booking-rules";
import { canReschedule, cancellationTerms } from "@/lib/cabinet-policy";
import { pageMeta } from "@/lib/site-content";
export const Route = createFileRoute("/gerer-rendez-vous")({
  staticData: { sitemap: false },
  head: () => ({
    ...pageMeta(
      "Gérer mon rendez-vous — Ô Cœur du Pied",
      "Modifier ou annuler votre rendez-vous avec votre lien privé.",
      undefined,
      "/gerer-rendez-vous",
    ),
    meta: [
      ...pageMeta(
        "Gérer mon rendez-vous — Ô Cœur du Pied",
        "Modifier ou annuler votre rendez-vous avec votre lien privé.",
      ).meta,
      { name: "robots", content: "noindex" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: Manage,
});
function Manage() {
  const [token, setToken] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof getManagedBooking>> | null>(null);
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<number[]>([]);
  const [start, setStart] = useState<number | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [changeReason,setChangeReason]=useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const read = useServerFn(getManagedBooking);
  const change = useServerFn(changeManagedBooking);
  const fetchSlots = useServerFn(getManagedSlots);
  useEffect(() => {
    const t = new URLSearchParams(window.location.hash.slice(1)).get("cle");
    if (t) {
      setToken(t);
      void read({ data: { token: t } })
        .then(setResult)
        .catch(() => setNotice("Lien invalide. Contactez le cabinet."));
    }
  }, [read]);
  const b = result && "booking" in result ? result.booking : null;
  async function loadDay(v: string) {
    setDate(v);
    setStart(null);
    const r = await fetchSlots({ data: { token, date: v } });
    setSlots(r.slots);
    if (r.error) setNotice(r.error);
  }
  const bookingDay = b
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(b.starts_at))
    : "";
  useEffect(() => {
    if (bookingDay && !date && upcomingDates(Date.now()).some((d) => d.date === bookingDay))
      void loadDay(bookingDay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingDay]);
  const terms = b
    ? cancellationTerms(Date.parse(b.starts_at), Date.now(), b.deposit_paid_cents)
    : null;
  async function act(action: "cancel" | "reschedule") {
    if(!changeReason.trim()){setNotice("Choisissez une raison (avec « Autre », précisez-la).");return;}
    setBusy(true);
    try {
      const r = await change({
        data: {
          token,
          action,
          acceptFee: accepted,
          changeReason,
          ...(action === "reschedule" && start !== null ? { date, start } : {}),
        },
      });
      setNotice("error" in r ? r.error : r.message);
      setResult(await read({ data: { token } }));
    } catch {
      setNotice("La demande n’a pas pu être vérifiée. Appelez le cabinet.");
    }
    setBusy(false);
  }
  return (
    <main>
      <section className="page-intro">
        <div className="site-width">
          <p className="eyebrow">Votre rendez-vous</p>
          <h1>Modifier ou annuler</h1>
          <p className="section-description">
            À moins de 24 heures, une modification nécessite un appel au 0476 79 43 09.
          </p>
        </div>
      </section>
      <section className="site-width section-space help-width">
        {!token ? (
          <p>
            Ouvrez le lien privé conservé après votre réservation. Vous n’avez pas de lien ?{" "}
            <a className="help-link" href="tel:+32476794309">
              Appelez le 0476 79 43 09
            </a>
            .
          </p>
        ) : result && "error" in result ? (
          <p role="alert">{result.error}</p>
        ) : b ? (
          <>
            <h2 className="section-title">
              {formatDateLong(Date.parse(b.starts_at))} · {formatTime(Date.parse(b.starts_at))}
            </h2>
            <p className="booking-hint">
              Avec {b.practitioner} · {b.location === "cabinet" ? "Au cabinet" : "À domicile"}
            </p>
            <Button variant="medicalOutline" asChild><Link to="/rendez-vous">Prendre un autre rdv</Link></Button>
            {b.status === "confirmed" && <ChangeReasonPicker label="Raison de votre demande" reasons={PATIENT_CHANGE_REASONS} onChange={setChangeReason}/>}
            {b.status === "confirmed" ? (
              <>
                {canReschedule(Date.parse(b.starts_at), Date.now()) && (
                  <div className="booking-step">
                    <h3>Changer l’heure ou la date</h3>
                    <p className="booking-hint">
                      La date actuelle est déjà sélectionnée : choisissez simplement une autre
                      heure, ou changez de date.
                    </p>
                    <input
                      type="date"
                      aria-label="Nouvelle date"
                      value={date}
                      onChange={(e) => void loadDay(e.target.value)}
                    />
                    <div className="booking-slots">
                      {slots.map((s) => (
                        <Button
                          key={s}
                          variant="medicalOutline"
                          aria-pressed={s === start}
                          onClick={() => setStart(s)}
                        >
                          {formatTime(s)}
                        </Button>
                      ))}
                    </div>
                    <Button
                      variant="medical"
                      disabled={busy || start === null}
                      onClick={() => act("reschedule")}
                    >
                      Confirmer la modification
                    </Button>
                  </div>
                )}
                {!canReschedule(Date.parse(b.starts_at), Date.now()) && (
                  <div className="booking-step">
                    <h3>Changer l’heure ou la date</h3>
                    <p>
                      Votre rendez-vous a lieu dans moins de 24 heures : la modification en ligne
                      n’est plus possible. Appelez-nous, nous vous trouvons une autre heure.
                    </p>
                    <Button variant="medical" asChild>
                      <a href="tel:+32476794309">Appeler le 0476 79 43 09</a>
                    </Button>
                  </div>
                )}
                <div className="booking-step">
                  <h3>Annuler mon rendez-vous</h3>
                  {terms?.late ? (
                    <>
                      <p>
                        {terms.retainedDepositCents
                          ? "Votre acompte de 20 € reste acquis au cabinet."
                          : "Frais d’annulation tardive : 25 €, à régler au cabinet."}{" "}
                        Un justificatif médical valide doit être envoyé à info.ocdp@gmail.com dans
                        les 24 heures suivant l’annulation pour demander une exonération.
                      </p>
                      <label>
                        <input
                          type="checkbox"
                          checked={accepted}
                          onChange={(e) => setAccepted(e.target.checked)}
                        />{" "}
                        J’accepte ces conditions d’annulation.
                      </label>
                    </>
                  ) : (
                    <label>
                      <input
                        type="checkbox"
                        checked={accepted}
                        onChange={(e) => setAccepted(e.target.checked)}
                      />{" "}
                      Je confirme vouloir annuler mon rendez-vous, sans frais.
                    </label>
                  )}
                  <Button
                    variant="destructive"
                    disabled={busy || !accepted}
                    onClick={() => act("cancel")}
                  >
                    Confirmer l’annulation
                  </Button>
                </div>
              </>
            ) : (
              <p className="booking-hint">
                {b.status === "cancelled"
                  ? "Ce rendez-vous est annulé."
                  : "Une mise à jour nécessite une vérification du cabinet."}
              </p>
            )}
          </>
        ) : (
          <p>Chargement du rendez-vous…</p>
        )}
        {notice && (
          <p role="status" className="booking-hint">
            {notice}
          </p>
        )}
      </section>
    </main>
  );
}
