import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageMeta, SHARE_IMAGE } from "@/lib/site-content";
import { CareBooklets } from "@/components/care-booklets";
import { carePages } from "@/lib/care-pages";

export const Route = createFileRoute("/tarifs")({
  staticData: { sitemap: true },
  head: () => pageMeta("Tarifs pédicure médicale spécialisée à Meise | Ô Cœur du Pied", "Tarifs des soins de pédicure médicale spécialisée Ô Cœur du Pied, au cabinet à Meise et à domicile, acompte et conditions d’annulation.", SHARE_IMAGE, "/tarifs"),
  component: Tarifs,
});

const rows = [["Soin de pédicure médicale spécialisée au cabinet (45 min)", "50 €"], ["Soin de pédicure médicale spécialisée à domicile (1 h)", "60 €"], ["Acompte pour une réservation à moins de 24 h", "20 €"], ["Annulation à moins de 24 h", "25 €"]];

function Tarifs() {
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Soins &amp; Tarifs</p><h1>Nos soins et nos tarifs</h1><p className="section-description">Des prix clairs, au cabinet comme à domicile, et des carnets de soins pour un suivi dans la durée.</p></div></section>
    <section className="site-width section-space help-width care-article">
      <h2>Prix des soins</h2>
      <table className="w-full text-left"><tbody>{rows.map(([n, p]) => <tr key={n} className="border-b border-border"><td className="py-3 pr-4">{n}</td><td className="py-3 font-semibold">{p}</td></tr>)}</tbody></table>
      <h2>Nos soins</h2>
      <ul>{carePages.map((c) => <li key={c.slug}><Link to="/soins/$slug" params={{ slug: c.slug }}>{c.h1}</Link></li>)}</ul>
      <p><Link to="/soins">Voir tous nos soins en détail</Link></p>
      <CareBooklets />
      <h2>Paiement</h2><p>Au cabinet comme à domicile, le paiement se fait à la fin du soin : en espèces ou par application mobile (Bancontact, Payconiq ou QR code).</p><p>À domicile : frais de parking éventuels à la charge du patient. Ce rappel est aussi affiché dans le formulaire, avant de confirmer le rendez-vous.</p>
      <p>Plus de détails dans le <Link to="/reglement">règlement du cabinet</Link> et la <Link to="/faq">FAQ</Link>.</p>
      <div className="help-actions"><Button asChild variant="medical" size="medical"><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button></div>
    </section>
  </main>;
}
