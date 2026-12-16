import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { articleBySlug, articles } from "@/lib/seo-local";
import { CABINET, pageMeta, SHARE_IMAGE, SITE_URL } from "@/lib/site-content";

export const Route = createFileRoute("/conseils_/$slug")({
  staticData: { sitemap: false },
  loader: ({ params }) => { const a = articleBySlug(params.slug); if (!a) throw notFound(); return { slug: a.slug }; },
  head: ({ loaderData }) => {
    const a = loaderData ? articleBySlug(loaderData.slug) : undefined;
    if (!a) return { meta: [{ title: "Conseil introuvable — Ô Cœur du Pied" }, { name: "robots", content: "noindex" }] };
    const base = pageMeta(a.title, a.description, SHARE_IMAGE, `/conseils/${a.slug}`);
    return { ...base, meta: [...base.meta.filter((m) => !("property" in m && m.property === "og:type")), { property: "og:type", content: "article" }], scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: a.h1, description: a.description, inLanguage: "fr-BE", mainEntityOfPage: `${SITE_URL}/conseils/${a.slug}`, datePublished: a.published, author: { "@type": "Organization", name: a.author }, publisher: { "@type": "Organization", name: CABINET.name } }) }] };
  },
  component: Page,
});

const dateFmt = new Intl.DateTimeFormat("fr-BE", { dateStyle: "long", timeZone: "UTC" });

function Page() {
  const a = articleBySlug(Route.useLoaderData().slug)!;
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow"><Link to="/conseils">Conseils</Link></p><h1>{a.h1}</h1><p className="section-description">{a.description}</p><p className="article-byline">Par {a.author} · Publié le <time dateTime={a.published}>{dateFmt.format(new Date(`${a.published}T12:00:00Z`))}</time></p></div></section>
    <article className="site-width section-space help-width care-article">
      {a.sections.map((s) => <section key={s.h || s.p[0]}>{s.h && <h2>{s.h}</h2>}{s.p.map((p) => <p key={p}>{p}</p>)}</section>)}
      <aside className="care-alert"><p><strong>Rappel médical :</strong> ces conseils sont généraux et ne remplacent pas l’avis de votre médecin. En cas de plaie, de rougeur, de chaleur ou de fièvre, consultez-le. Le soir et le week-end : médecin de garde <a href="tel:1733">1733</a>. Urgence grave : <a href="tel:112">112</a>.</p></aside>
      {a.care && <p>En savoir plus : <Link to="/soins/$slug" params={{ slug: a.care }}>notre soin associé</Link>.</p>}
      <div className="help-actions"><Button asChild variant="medical" size="medical"><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button></div>
      <p className="rounded-lg border border-border p-4">🎁 <strong>Une idée cadeau ?</strong> Prenez soin d’un proche, offrez-lui un soin de pédicure médicale spécialisée : <Link to="/bons-cadeaux">bons cadeaux dès 50 €</Link>, valables 2 ans.</p>
      <h2>Autres conseils</h2><ul>{articles.filter((o) => o.slug !== a.slug).map((o) => <li key={o.slug}><Link to="/conseils/$slug" params={{ slug: o.slug }}>{o.h1}</Link></li>)}</ul>
    </article>
  </main>;
}
