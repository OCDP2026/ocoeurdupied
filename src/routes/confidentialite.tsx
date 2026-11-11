import { createFileRoute } from "@tanstack/react-router";
import { CABINET, pageMeta } from "@/lib/site-content";

export const Route = createFileRoute("/confidentialite")({
  staticData: { sitemap: true },
  head: () => pageMeta("Politique de confidentialité — Ô Cœur du Pied", "Comment Ô Cœur du Pied protège vos données personnelles et médicales.", undefined, "/confidentialite"),
  component: Page,
});

function Page() {
  return <main>
    <section className="page-intro"><div className="site-width"><h1>Politique de confidentialité</h1></div></section>
    <section className="site-width section-space help-width care-article">
      <p>{CABINET.name} — {CABINET.street}, {CABINET.postalCode} {CABINET.city}. Téléphone : {CABINET.phone}. E-mail : {CABINET.email}.</p>
      <p>Numéro d’entreprise : {CABINET.vat}. Responsable : [À COMPLÉTER].</p>
      <p>Les données saisies lors de la réservation (nom, coordonnées, date de naissance, motif) servent uniquement à organiser votre rendez-vous. Le site n’utilise aucun cookie de suivi publicitaire. Les conversations avec l’aide en ligne ne sont pas conservées. Pour consulter ou supprimer vos données, écrivez à {CABINET.email}. Durée de conservation : [À COMPLÉTER].</p>
    </section>
  </main>;
}
