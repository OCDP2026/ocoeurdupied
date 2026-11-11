import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { startDepositTest, checkDepositTest } from "@/lib/payment.functions";
import { pageMeta } from "@/lib/site-content";
export const Route = createFileRoute("/paiement")({
  validateSearch: (s: Record<string, unknown>): { session_id?: string | undefined } => ({
    session_id:
      typeof s["session_id"] === "string" && /^cs_test_[a-zA-Z0-9_]+$/.test(s["session_id"])
        ? s["session_id"]
        : undefined,
  }),
  staticData: { sitemap: false },
  head: () =>
    pageMeta(
      "Essai de paiement de l’acompte — Ô Cœur du Pied",
      "Paiement de test de l’acompte de réservation de 20 €.", undefined, "/paiement", true
    ),
  component: Payment,
});
const token = import.meta.env["VITE_PAYMENTS_CLIENT_TOKEN"];
const stripe = token?.startsWith("pk_test_") ? loadStripe(token) : null;
function Payment() {
  const { session_id } = Route.useSearch();
  const begin = useServerFn(startDepositTest);
  const check = useServerFn(checkDepositTest);
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (session_id)
      void check({ data: { sessionId: session_id } }).then((r) =>
        setNotice(
          "error" in r
            ? r.error
            : r.paid
              ? "Paiement de test vérifié : 20 €. Aucun rendez-vous réel n’a été créé."
              : "Le paiement n’est pas encore confirmé.",
        ),
      );
  }, [session_id, check]);
  return (
    <main>
      <section className="page-intro">
        <div className="site-width">
          <p className="eyebrow">Paiement de test</p>
          <h1>Acompte de réservation · 20 €</h1>
          <p className="section-description">
            Mode test uniquement : aucun argent réel n’est encaissé et aucun rendez-vous réel n’est
            confirmé.
          </p>
        </div>
      </section>
      <section className="site-width section-space help-width">
        {!stripe ? (
          <p className="booking-hint">
            Les essais de paiement sont disponibles dans l’aperçu. L’encaissement réel n’est pas
            activé.
          </p>
        ) : secret ? (
          <EmbeddedCheckoutProvider stripe={stripe} options={{ clientSecret: secret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        ) : !session_id ? (
          <form
            className="booking-fields"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              const r = await begin({ data: { email } });
              if ("error" in r) setNotice(r.error);
              else setSecret(r.clientSecret);
              setBusy(false);
            }}
          >
            <label className="wide">
              Adresse e-mail
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <Button variant="medical" disabled={busy}>
              Essayer le paiement de 20 €
            </Button>
          </form>
        ) : null}
        {notice && (
          <p className="booking-hint" role="status">
            {notice}
          </p>
        )}
      </section>
    </main>
  );
}
