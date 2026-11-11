import { createFileRoute } from "@tanstack/react-router";
import { Fragment } from "react";
import { policyArticles } from "@/lib/cabinet-policy";
import { pageMeta } from "@/lib/site-content";
export const Route = createFileRoute("/reglement")({
  staticData: { sitemap: true },
  head: () =>
    pageMeta(
      "Règlement du cabinet & CGV — Ô Cœur du Pied",
      "Conditions de réservation, acompte de 20 €, frais d’annulation tardive de 25 € et justificatif médical sous 24 heures.", undefined, "/reglement"
    ),
  component: Regulations,
});
function Regulations() {
  return (
    <main>
      <section className="page-intro">
        <div className="site-width">
          <p className="eyebrow">Ô Cœur du Pied · Meise</p>
          <h1>Règlement du cabinet & CGV</h1>
          <p className="section-description">
            Conditions Générales de Vente et Règlement du Cabinet
          </p>
        </div>
      </section>
      <section className="site-width section-space help-width">
        <p className="booking-hint">
          Version du 7 novembre 2026 · Les paiements en ligne sont actuellement en mode test.
        </p>
        <article className="policy-article">
          <h2>Praticiennes indépendantes</h2>
          <p>Les soins sont dispensés par des praticiennes indépendantes effectuant leurs prestations en leur nom propre. Ô Cœur du Pied est un nom commercial édité par S. Lincz (BCE : BE0761576494).</p>
        </article>
        {policyArticles.map((a) => (
          <article className="policy-article" key={a.title}>
            <h2>{a.title}</h2>
            <p>
              {a.parts.map((part, i) =>
                typeof part === "string" ? (
                  <Fragment key={i}>{part}</Fragment>
                ) : (
                  <a
                    key={i}
                    href={part.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4"
                  >
                    {part.label}
                  </a>
                ),
              )}
            </p>
          </article>
        ))}
      </section>
    </main>
  );
}
