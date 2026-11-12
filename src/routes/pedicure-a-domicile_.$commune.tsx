import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CalendarDays, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { carePages } from "@/lib/care-pages";
import { homeZones, zoneBySlug } from "@/lib/seo-local";
import { pageMeta, SHARE_IMAGE, SITE_URL } from "@/lib/site-content";

export const Route = createFileRoute("/pedicure-a-domicile_/$commune")({
  staticData: { sitemap: false },
  loader: ({ params }) => { const z = zoneBySlug(params.commune); if (!z) throw notFound(); return { slug: z.slug }; },
  head: ({ loaderData }) => {
    const z = loaderData ? zoneBySlug(loaderData.slug) : undefined;
    if (!z) return { meta: [{ title: "Commune introuvable — Ô Cœur du Pied" }, { name: "robots", content: "noindex" }] };
    const base = pageMeta(`Pédicure médicale à domicile à ${z.name} (${z.code}) | Ô Cœur du Pied`, `Soins de pédicure médicale à domicile à ${z.name} (${z.code}) : ongles, cors, peau sèche, pieds sensibles et seniors. Soin à domicile : 60 €. Réservation en ligne.`, SHARE_IMAGE, `/pedicure-a-domicile/${z.slug}`);
    return { ...base, scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` }, { "@type": "ListItem", position: 2, name: "Soins à domicile", item: `${SITE_URL}/pedicure-a-domicile` }, { "@type": "ListItem", position: 3, name: z.name, item: `${SITE_URL}/pedicure-a-domicile/${z.slug}` }] }) }] };
  },
  component: Page,
});

function Page() {
  const z = zoneBySlug(Route.useLoaderData().slug);
  if (!z) return null;
  const near = homeZones.filter((o) => o.slug !== z.slug && o.region === z.region).sort((a, b) => Math.hypot(a.lat - z.lat, a.lng - z.lng) - Math.hypot(b.lat - z.lat, b.lng - z.lng)).slice(0, 6);
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow"><Link to="/pedicure-a-domicile">Soins à domicile</Link></p><h1>Pédicure médicale à domicile à {z.name}</h1><p className="section-description">Code postal {z.code} · {z.region}</p></div></section>
    <article className="site-width section-space help-width care-article">
      <p>Vous habitez à {z.name} ({z.code}) et vous ne pouvez pas facilement vous déplacer ? Une pédicure médicale d’Ô Cœur du Pied vient chez vous pour soigner vos pieds, avec le même matériel et la même hygiène qu’au cabinet de Meise.</p>
      <h2>Les soins proposés à domicile</h2>
      <ul>{carePages.map((c) => <li key={c.slug}><Link to="/soins/$slug" params={{ slug: c.slug }}>{c.h1}</Link></li>)}</ul>
      <h2>Tarif et paiement</h2>
      <p>Soin à domicile : 60 € (au moins une heure). Frais de parking éventuels à la charge du patient. Paiement en espèces ou par application mobile (Bancontact, Payconiq ou QR code).</p>
      <p><strong>Ce soin ne remplace pas un avis médical. En cas de plaie, d’infection ou de douleur inquiétante, consultez votre médecin.</strong></p>
      <div className="help-actions"><Button asChild variant="medical" size="medical"><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button><Button asChild variant="medicalOutline" size="medical"><a href="tel:+32476794309"><Phone />0476 79 43 09</a></Button></div>
      <h2>Communes proches</h2>
      <ul>{near.map((o) => <li key={o.slug}><Link to="/pedicure-a-domicile/$commune" params={{ commune: o.slug }}>{o.name} ({o.code})</Link></li>)}</ul>
    </article>
  </main>;
}
