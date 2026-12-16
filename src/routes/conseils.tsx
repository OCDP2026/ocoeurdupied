import { createFileRoute, Link } from "@tanstack/react-router";
import { articles } from "@/lib/seo-local";
import { pageMeta, SHARE_IMAGE } from "@/lib/site-content";

export const Route = createFileRoute("/conseils")({
  staticData: { sitemap: true },
  head: () => pageMeta("Conseils pour la santé des pieds | Ô Cœur du Pied", "Conseils simples d’une pédicure médicale spécialisée : ongle incarné, hygiène, hydratation, pieds des seniors et pieds sensibles.", SHARE_IMAGE, "/conseils"),
  component: Page,
});

function Page() {
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Conseils</p><h1>Conseils pour vos pieds</h1><p className="section-description">Des gestes simples pour garder des pieds en bonne santé.</p></div></section>
    <section className="site-width section-space help-width care-article">
      {articles.map((a) => <article key={a.slug}><h2><Link to="/conseils/$slug" params={{ slug: a.slug }}>{a.h1}</Link></h2><p>{a.description}</p><p><Link className="help-link" to="/conseils/$slug" params={{ slug: a.slug }}>Lire le conseil</Link></p></article>)}
    </section>
  </main>;
}
