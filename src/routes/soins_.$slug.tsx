import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CalendarDays, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { carePageBySlug, carePages } from "@/lib/care-pages";
import { MUTUELLE_NOTE, pageMeta, SHARE_IMAGE, SITE_URL } from "@/lib/site-content";

export const Route = createFileRoute("/soins_/$slug")({
  staticData: { sitemap: false },
  loader: ({ params }) => {
    const page = carePageBySlug(params.slug);
    if (!page) throw notFound();
    return { slug: page.slug };
  },
  head: ({ loaderData }) => {
    const page = loaderData ? carePageBySlug(loaderData.slug) : undefined;
    if (!page) return { meta: [{ title: "Soin introuvable — Ô Cœur du Pied" }, { name: "robots", content: "noindex" }] };
    const base = pageMeta(page.title, page.description, SHARE_IMAGE, `/soins/${page.slug}`);
    return { ...base, scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` }, { "@type": "ListItem", position: 2, name: "Les soins", item: `${SITE_URL}/soins` }, { "@type": "ListItem", position: 3, name: page.h1, item: `${SITE_URL}/soins/${page.slug}` }] }) }] };
  },
  component: CarePageView,
});

function CarePageView() {
  const { slug } = Route.useLoaderData();
  const page = carePageBySlug(slug)!;
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow"><Link to="/soins">Les soins</Link></p><h1>{page.h1}</h1></div></section>
    <article className="site-width section-space help-width care-article">
      <h2>De quoi s’agit-il ?</h2>{page.intro.map((p) => <p key={p}>{p}</p>)}
      <h2>Comment se déroule le soin ?</h2><ul>{page.steps.map((s) => <li key={s}>{s}</li>)}</ul>
      <h2>Tarif</h2><p>Soin au cabinet : 50 €. Soin à domicile : 60 € (frais de parking éventuels à la charge du patient). Voir aussi <Link to="/tarifs">tous nos tarifs</Link>.</p>
      <div className="help-actions"><Button asChild variant="medical" size="medical"><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button><Button asChild variant="medicalOutline" size="medical"><a href="tel:+32476794309"><Phone />0476 79 43 09</a></Button></div>
      {slug === "pieds-sensibles-et-diabetiques" && <>
        <aside className="care-alert" aria-labelledby="medecin-title"><h2 id="medecin-title">Quand consulter un médecin ?</h2><p>Contactez votre médecin sans attendre si vous remarquez :</p><ul><li>une plaie, même petite, qui ne guérit pas ;</li><li>une rougeur qui s’étend ;</li><li>une zone chaude ou gonflée ;</li><li>de la fièvre.</li></ul><p>Le soir et le week-end : médecin de garde au <a href="tel:1733">1733</a>. Urgence grave : <a href="tel:112">112</a>.</p></aside>
        <p>{MUTUELLE_NOTE}</p>
      </>}
      <h2>Questions fréquentes</h2>{page.faq.map((f) => <div key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>)}
      {page.conclusion && <p className="care-conclusion"><strong>{page.conclusion}</strong></p>}
      <h2>Autres soins</h2><ul>{carePages.filter((c) => c.slug !== slug).map((c) => <li key={c.slug}><Link to="/soins/$slug" params={{ slug: c.slug }}>{c.h1}</Link></li>)}</ul>
    </article>
  </main>;
}
