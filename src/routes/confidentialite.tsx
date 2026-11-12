import { createFileRoute } from "@tanstack/react-router";
import { CABINET, PRIVACY_NOTICE, pageMeta } from "@/lib/site-content";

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
      <p>Nom commercial : {CABINET.name}, édité par {CABINET.editor} (responsable du traitement). Numéro d’entreprise (BCE) : {CABINET.vat}.</p>
      <p>Les soins sont dispensés par des praticiennes indépendantes effectuant leurs prestations en leur nom propre.</p>
      <p>Les données saisies lors de la réservation (nom, coordonnées, date de naissance, motif) servent uniquement à organiser votre rendez-vous. Le site n’utilise aucun cookie de suivi publicitaire. Les conversations avec l’aide en ligne ne sont pas conservées. Pour consulter ou supprimer vos données, écrivez à {CABINET.email}.</p>
      <h2>Partage au sein de l’équipe</h2>
      <p>{PRIVACY_NOTICE}</p>
      <p>Durée de conservation : les données du dossier patient et du suivi des rendez-vous sont conservées conformément aux obligations légales de l’activité de soins en Belgique, dans un archivage sécurisé de 10 ans.</p>
    </section>
  </main>;
}
