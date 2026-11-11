import { createFileRoute } from "@tanstack/react-router";
import { CABINET, pageMeta } from "@/lib/site-content";

export const Route = createFileRoute("/mentions-legales")({
  staticData: { sitemap: true },
  head: () => pageMeta("Mentions légales — Ô Cœur du Pied", "Informations légales sur le site Ô Cœur du Pied, pédicure médicale à Meise.", undefined, "/mentions-legales"),
  component: Page,
});

function Page() {
  return <main>
    <section className="page-intro"><div className="site-width"><h1>Mentions légales</h1></div></section>
    <section className="site-width section-space help-width care-article">
      <p>{CABINET.name} — {CABINET.street}, {CABINET.postalCode} {CABINET.city}. Téléphone : {CABINET.phone}. E-mail : {CABINET.email}.</p>
      <p>Nom commercial : {CABINET.name}, édité par {CABINET.editor}. Numéro d’entreprise (BCE) : {CABINET.vat}.</p>
      <p>Les soins sont dispensés par des praticiennes indépendantes effectuant leurs prestations en leur nom propre.</p>
      <p>Hébergement : Lovable. Le contenu de ce site est fourni à titre informatif et ne remplace pas un avis médical.</p>
    </section>
  </main>;
}
