import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CABINET, pageMeta, SHARE_IMAGE, SITE_URL } from "@/lib/site-content";

// Page commune Wemmel (validée par Sophie le 13/12/2026). Prioritaire sur la redirection générique des communes.
const TITLE = "Pédicure à domicile à Wemmel (1780) | Ô Cœur du Pied";
const DESC = "Pédicure médicale spécialisée à domicile à Wemmel : ongles épais, ongle incarné, cors, pieds diabétiques et seniors. 60 € à domicile. Cabinet tout proche à Meise.";

export const Route = createFileRoute("/pedicure-a-domicile_/wemmel")({
  staticData: { sitemap: true },
  head: () => {
    const base = pageMeta(TITLE, DESC, SHARE_IMAGE, "/pedicure-a-domicile/wemmel");
    return { ...base, links: [...base.links, { rel: "alternate", hrefLang: "fr-BE", href: `${SITE_URL}/pedicure-a-domicile/wemmel` }, { rel: "alternate", hrefLang: "nl-BE", href: `${SITE_URL}/nl/pedicure-aan-huis/wemmel` }] };
  },
  component: Page,
});

function Page() {
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow"><Link to="/pedicure-a-domicile">Soins à domicile</Link></p><h1>Pédicure médicale spécialisée à domicile à Wemmel (1780)</h1><p className="section-description">Cabinet tout proche à Meise · <a href="/nl/pedicure-aan-huis/wemmel" hrefLang="nl" lang="nl">Nederlands</a></p></div></section>
    <article className="site-width section-space help-width care-article">
      <p>Ô Cœur du Pied se déplace chez vous à Wemmel pour vos soins de pédicure médicale spécialisée. Notre cabinet de Meise est tout proche : nous venons régulièrement dans la commune, ce qui facilite les rendez-vous à domicile.</p>
      <p><strong>Nos soins à domicile :</strong> ongles épais ou incarnés, cors et durillons, talons secs et crevasses, pieds des seniors, pieds diabétiques et sensibles.</p>
      <p><strong>Tarif :</strong> 60 € à domicile (frais de stationnement éventuels en plus). 50 € au cabinet de Meise.</p>
      <p><strong>Maison de repos ou résidence-services à Wemmel ?</strong> Appelez-nous au <a href={CABINET.phoneHref}>{CABINET.phone}</a> : nous vérifions avec vous et avec l’établissement ce qui est possible.</p>
      <p><strong>Communes voisines :</strong> Meise, Strombeek-Bever, Grimbergen, Jette, Laeken.</p>
      <div className="help-actions"><Button asChild variant="medical" size="medical"><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button><Button asChild variant="medicalOutline" size="medical"><a href={CABINET.phoneHref}><Phone />Appeler</a></Button></div>
      <p>Lire notre article : <Link to="/conseils/$slug" params={{ slug: "pedicure-a-domicile-wemmel" }}>une pédicure médicale spécialisée qui vient chez vous à Wemmel</Link>.</p>
    </article>
  </main>;
}
