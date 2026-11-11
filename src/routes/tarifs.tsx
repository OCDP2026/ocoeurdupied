import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageMeta, SHARE_IMAGE } from "@/lib/site-content";

export const Route = createFileRoute("/tarifs")({
  staticData: { sitemap: true },
  head: () => pageMeta("Tarifs pédicure médicale à Meise | Ô Cœur du Pied", "Tarifs des soins de pédicure médicale Ô Cœur du Pied, au cabinet à Meise et à domicile, acompte et conditions d’annulation.", SHARE_IMAGE, "/tarifs"),
  component: Tarifs,
});

const rows = [["Soin de pédicure médicale au cabinet (45 min)", "[À COMPLÉTER]"], ["Soin de pédicure médicale à domicile (1 h)", "[À COMPLÉTER]"], ["Supplément ongle incarné (15 min)", "[À COMPLÉTER]"], ["Orthonyxie (pose et suivi)", "[À COMPLÉTER]"], ["Orthoplastie sur mesure", "[À COMPLÉTER]"], ["Acompte pour une réservation à moins de 24 h", "20 €"], ["Annulation à moins de 24 h", "25 €"]];

function Tarifs() {
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Tarifs</p><h1>Nos tarifs</h1><p className="section-description">Des prix clairs, au cabinet comme à domicile.</p></div></section>
    <section className="site-width section-space help-width care-article">
      <h2>Prix des soins</h2>
      <table className="w-full text-left"><tbody>{rows.map(([n, p]) => <tr key={n} className="border-b border-border"><td className="py-3 pr-4">{n}</td><td className="py-3 font-semibold">{p}</td></tr>)}</tbody></table>
      <h2>Paiement</h2><p>À domicile, le paiement se fait à la fin du soin, en espèces ou par application bancaire (QR code). Au cabinet : [À COMPLÉTER]. Les frais de parking éventuels restent à votre charge.</p>
      <h2>Remboursement</h2><p>[À VÉRIFIER] Certaines mutuelles interviennent pour les soins de pédicure médicale. Renseignez-vous auprès de la vôtre.</p>
      <p>Plus de détails dans le <Link to="/reglement">règlement du cabinet</Link> et la <Link to="/faq">FAQ</Link>.</p>
      <div className="help-actions"><Button asChild variant="medical" size="medical"><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button></div>
    </section>
  </main>;
}
