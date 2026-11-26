import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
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
  const [comment, setComment] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [autoOpenCancel, setAutoOpenCancel] = useState(false);
  const [rescheduleStep, setRescheduleStep] = useState<"closed" | "ask_keep" | "ask_which">("closed");
  const [certificate, setCertificate] = useState<{ name: string; mimeType: string; base64: string } | null>(null);
  const [certError, setCertError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const read = useServerFn(getManagedBooking);
  const change = useServerFn(changeManagedBooking);
  const fetchSlots = useServerFn(getManagedSlots);
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const t = params.get("cle");
    if (params.get("action") === "annuler") setAutoOpenCancel(true);
    if (t) {
      setToken(t);
      void read({ data: { token: t } })
        .then(setResult)
        .catch(() => setNotice("Lien invalide. Contactez le cabinet."));
    }
  }, [read]);
  const b = result && "booking" in result ? result.booking : null;
  useEffect(() => {
    if (autoOpenCancel && b?.status === "confirmed") {
      setCancelOpen(true);
      setAutoOpenCancel(false);
    }
  }, [autoOpenCancel, b?.status]);
  async function onPickCertificate(file: File | null) {
    setCertError("");
    if (!file) { setCertificate(null); return; }
    if (file.size > 5 * 1024 * 1024) { setCertError("Le fichier dépasse 5 Mo. Choisissez un fichier plus léger."); setCertificate(null); return; }
    const mimeType = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg");
    if (!["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].includes(mimeType)) {
      setCertError("Format accepté : PDF ou photo (JPG, PNG, WEBP, HEIC).");
      setCertificate(null);
      return;
    }
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    setCertificate({ name: file.name, mimeType, base64: btoa(bin) });
  }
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
  async function act(action: "cancel" | "reschedule" | "keep_both") {
    setBusy(true);
    try {
      const r = await change({
        data: {
          token,
          action,
          acceptFee: accepted,
          ...(comment.trim() ? { changeReason: comment.trim() } : {}),
          ...((action === "reschedule" || action === "keep_both") && start !== null ? { date, start } : {}),
          ...(action === "cancel" && certificate ? { certificate } : {}),
        },
      });
      setNotice("error" in r ? r.error : r.message);
      if (!("error" in r) && action === "cancel") setCancelOpen(false);
      if (!("error" in r) && (action === "reschedule" || action === "keep_both")) {
        setRescheduleStep("closed");
        setStart(null);
      }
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
            {b.status === "confirmed" ? (
              <>
                <label className="grid gap-1 text-sm">
                  Commentaire éventuel (facultatif)
                  <textarea
                    className="input"
                    rows={2}
                    maxLength={480}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Ajoutez une précision si vous le souhaitez…"
                  />
                </label>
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
                        <button
                          key={s}
                          type="button"
                          className="slot-practitioner"
                          data-tone={b.practitioner.toLowerCase()}
                          aria-pressed={s === start}
                          onClick={() => setStart(s)}
                        >
                          {formatTime(s)}
                        </button>
                      ))}
                    </div>
                    <Button
                      variant="medical"
                      disabled={busy || start === null}
                      onClick={() => setRescheduleStep("ask_keep")}
                    >
                      Confirmer la modification
                    </Button>
                  </div>
                )}
                <Dialog open={rescheduleStep !== "closed"} onOpenChange={(open) => { if (!open) setRescheduleStep("closed"); }}>
                  <DialogContent className="grid gap-4">
                    <DialogTitle>
                      {rescheduleStep === "ask_keep"
                        ? "Conserver également votre créneau précédent ?"
                        : "Quel rendez-vous souhaitez-vous garder ?"}
                    </DialogTitle>
                    <DialogDescription>
                      {start !== null
                        ? `Nouveau créneau sélectionné : ${formatDateLong(start)} à ${formatTime(start)}.`
                        : "Choisissez comment enregistrer cette modification."}
                    </DialogDescription>
                    {rescheduleStep === "ask_keep" && start !== null && (
                      <>
                        <p className="text-sm">
                          Souhaitez-vous conserver également votre créneau précédent du{" "}
                          <strong>
                            {formatDateLong(Date.parse(b.starts_at))} à {formatTime(Date.parse(b.starts_at))}
                          </strong>{" "}
                          ?
                        </p>
                        <div className="grid gap-2">
                          <Button variant="medical" disabled={busy} onClick={() => void act("keep_both")}>
                            Oui, conserver les deux rendez-vous
                          </Button>
                          <Button variant="medicalOutline" disabled={busy} onClick={() => setRescheduleStep("ask_which")}>
                            Non, ne garder qu’un seul rendez-vous
                          </Button>
                        </div>
                      </>
                    )}
                    {rescheduleStep === "ask_which" && start !== null && (
                      <>
                        <p className="text-sm">
                          Quel rendez-vous souhaitez-vous garder ? Le créneau non retenu sera immédiatement libéré.
                        </p>
                        <div className="grid gap-2">
                          <Button variant="medical" disabled={busy} onClick={() => void act("reschedule")}>
                            Garder le nouveau : {formatDateLong(start)} à {formatTime(start)}
                          </Button>
                          <Button
                            variant="medicalOutline"
                            disabled={busy}
                            onClick={() => {
                              setRescheduleStep("closed");
                              setStart(null);
                              setNotice(
                                `Votre rendez-vous du ${formatDateLong(Date.parse(b.starts_at))} à ${formatTime(Date.parse(b.starts_at))} est conservé sans changement.`,
                              );
                            }}
                          >
                            Garder l’ancien : {formatDateLong(Date.parse(b.starts_at))} à {formatTime(Date.parse(b.starts_at))}
                          </Button>
                        </div>
                      </>
                    )}
                  </DialogContent>
                </Dialog>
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
                  <Button
                    variant="destructive"
                    disabled={busy}
                    onClick={() => setCancelOpen(true)}
                  >
                    Annuler mon RDV
                  </Button>
                </div>
                <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
                  <DialogContent className="grid gap-4">
                    <DialogTitle>Annuler mon rendez-vous</DialogTitle>
                    <DialogDescription>
                      Rappel des conditions d’annulation du cabinet Ô Cœur du Pied.
                    </DialogDescription>
                    <div className="grid gap-2 text-sm">
                      <p>
                        <strong>Annulation tardive :</strong> des frais forfaitaires de{" "}
                        <strong>25 €</strong> sont prévus pour toute annulation effectuée à moins de
                        24 heures du rendez-vous
                        {terms?.retainedDepositCents
                          ? " (ou conservation de votre acompte de 20 € en cas de désistement le jour même, sans cumul)."
                          : "."}
                      </p>
                      <p>
                        <strong>Seul un certificat médical valide</strong> justifie une annulation
                        sans frais (à joindre ci-dessous ou à transmettre sous 24 heures à{" "}
                        <a className="help-link" href="mailto:info.ocdp@gmail.com">
                          info.ocdp@gmail.com
                        </a>
                        ).
                      </p>
                      <p>
                        Une question ? Contactez le{" "}
                        <a className="help-link font-semibold" href="tel:+32476794309">
                          0476 79 43 09
                        </a>{" "}
                        pour de plus amples informations.
                      </p>
                    </div>
                    <label className="grid gap-1 text-sm">
                      Joindre un certificat médical (PDF ou photo, facultatif)
                      <input
                        type="file"
                        className="input"
                        accept="application/pdf,image/*"
                        onChange={(e) => void onPickCertificate(e.target.files?.[0] ?? null)}
                      />
                      {certificate && (
                        <span className="text-xs text-muted-foreground">
                          Pièce jointe sélectionnée : {certificate.name}
                        </span>
                      )}
                      {certError && (
                        <span role="alert" className="text-xs text-destructive">
                          {certError}
                        </span>
                      )}
                    </label>
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={accepted}
                        onChange={(e) => setAccepted(e.target.checked)}
                      />
                      <span>
                        {terms?.late
                          ? "J’ai pris connaissance des frais de 25 € (sauf certificat médical) et je confirme vouloir annuler mon rendez-vous."
                          : "Je confirme vouloir annuler mon rendez-vous."}
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="destructive"
                        disabled={busy || !accepted}
                        onClick={() => void act("cancel")}
                      >
                        Confirmer l’annulation
                      </Button>
                      <Button variant="medicalOutline" onClick={() => setCancelOpen(false)}>
                        Conserver mon rendez-vous
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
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
