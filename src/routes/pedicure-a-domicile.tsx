import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { homeZones } from "@/lib/seo-local";
import { homeSectors } from "@/lib/home-sectors";
import { pageMeta, SHARE_IMAGE } from "@/lib/site-content";

export const Route = createFileRoute("/pedicure-a-domicile")({
  staticData: { sitemap: true },
  head: () => pageMeta("Pédicure médicale à domicile à Bruxelles et Brabant flamand | Ô Cœur du Pied", "Soins de pédicure médicale à domicile dans 8 secteurs de Bruxelles et du Brabant flamand autour de Meise. Soin à domicile : 60 €.", SHARE_IMAGE, "/pedicure-a-domicile"),
  component: Page,
});

function Page() {
  const groups = ["Bruxelles", "Brabant flamand"] as const;
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Soins à domicile</p><h1>Pédicure médicale à domicile</h1><p className="section-description">Quand se déplacer est difficile, la praticienne vient chez vous, à Bruxelles et dans le Brabant flamand.</p></div></section>
    <section className="site-width section-space help-width care-article">
      <h2>Comment ça se passe ?</h2>
      <p>Le soin de base dure 45 minutes. Nous réservons au moins une heure pour l’intervention et l’organisation du déplacement. Nous apportons le matériel et appliquons les mêmes règles d’hygiène qu’au cabinet. Tarif : 60 €. Frais de parking éventuels à la charge du patient. Paiement à la fin du soin, en espèces ou par application mobile (Bancontact, Payconiq ou QR code).</p>
      <div className="help-actions"><Button asChild variant="medical" size="medical"><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button><Button asChild variant="medicalOutline" size="medical"><a href="tel:+32476794309"><Phone />0476 79 43 09</a></Button></div>
      <h2>Nos secteurs</h2>
      <ul>{homeSectors.map((s) => <li key={s.slug}><Link to="/pedicure-a-domicile/$commune" params={{ commune: s.slug }}>{s.name}</Link> — {s.codes.join(", ")}</li>)}</ul>
      {groups.map((g) => <div key={g}><h2>Liste complète des communes — {g}</h2><ul className="grid gap-2 sm:grid-cols-2">{homeZones.filter((z) => z.region === g).map((z) => <li key={z.code}>{z.name} ({z.code})</li>)}</ul></div>)}
      <p>Votre code postal n’est pas dans la liste (par exemple 1000 ou 1210) ? Appelez-nous au <a href="tel:+32476794309">0476 79 43 09</a>.</p>
    </section>
  </main>;
}
