import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { CalendarDays, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { carePages } from "@/lib/care-pages";
import { zoneBySlug } from "@/lib/seo-local";
import { homeSectors, sectorBySlug, sectorForCode, sectorZones , publicSectorLabel } from "@/lib/home-sectors";
import { pageMeta, SHARE_IMAGE, SITE_URL } from "@/lib/site-content";

// Le paramètre accepte un secteur ; les anciennes adresses de communes sont redirigées (301).
export const Route = createFileRoute("/pedicure-a-domicile_/$commune")({
  staticData: { sitemap: false },
  loader: ({ params }) => {
    const sector = sectorBySlug(params.commune);
    if (sector) return { slug: sector.slug };
    const zone = zoneBySlug(params.commune);
    const target = zone ? sectorForCode(zone.code) : undefined;
    if (target) throw redirect({ to: "/pedicure-a-domicile/$commune", params: { commune: target.slug }, statusCode: 301 });
    throw notFound();
  },
  head: ({ loaderData }) => {
    const s = loaderData ? sectorBySlug(loaderData.slug) : undefined;
    if (!s) return { meta: [{ title: "Secteur introuvable — Ô Cœur du Pied" }, { name: "robots", content: "noindex" }] };
    const path = `/pedicure-a-domicile/${s.slug}`;
    return { ...pageMeta(s.title, s.description, SHARE_IMAGE, path), scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` }, { "@type": "ListItem", position: 2, name: "Soins à domicile", item: `${SITE_URL}/pedicure-a-domicile` }, { "@type": "ListItem", position: 3, name: publicSectorLabel(s), item: `${SITE_URL}${path}` }] }) }] };
  },
  component: Page,
});

function Page() {
  const s = sectorBySlug(Route.useLoaderData().slug);
  if (!s) return null;
  const zones = sectorZones(s);
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow"><Link to="/pedicure-a-domicile">Soins à domicile</Link></p><h1>Pédicure médicale spécialisée à domicile — {publicSectorLabel(s)}</h1><p className="section-description">Codes postaux : {s.codes.join(", ")}</p></div></section>
    <article className="site-width section-space help-width care-article">
      <p>{s.intro}</p>
      <h2>Communes desservies</h2>
      <ul className="grid gap-2 sm:grid-cols-2">{zones.map((z) => <li key={z.code}>{z.name} ({z.code})</li>)}</ul>
      <h2>Depuis le cabinet de Meise</h2>
      <p>{s.access}</p>
      <h2>Les soins les plus demandés</h2>
      <p>{s.care}</p>
      <ul>{carePages.map((c) => <li key={c.slug}><Link to="/soins/$slug" params={{ slug: c.slug }}>{c.h1.split(/[,:]/)[0]}</Link></li>)}</ul>
      <h2>Tarif et paiement</h2>
      <p>Soin à domicile : 60 € (au moins une heure réservée). Frais de parking éventuels à la charge du patient. Paiement à la fin du soin, en espèces ou par application mobile (Bancontact, Payconiq ou QR code).</p>
      <h2>Vos questions</h2>
      {s.faq.map((f) => <div key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>)}
      <div className="help-actions"><Button asChild variant="medical" size="medical"><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button><Button asChild variant="medicalOutline" size="medical"><a href="tel:+32476794309"><Phone />0476 79 43 09</a></Button></div>
      <h2>Autres secteurs</h2>
      <ul>{homeSectors.filter((o) => o.slug !== s.slug).map((o) => <li key={o.slug}><Link to="/pedicure-a-domicile/$commune" params={{ commune: o.slug }}>{o.name}</Link></li>)}</ul>
    </article>
  </main>;
}
