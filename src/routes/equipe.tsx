import { createFileRoute } from "@tanstack/react-router";
import { ContactBand } from "@/components/site-shell";
import { CABINET, SITE_URL, pageMeta, teamDynamicText, teamMembers, teamPillars, teamPresentation, teamQuote } from "@/lib/site-content";

export const Route = createFileRoute("/equipe")({ staticData: { sitemap: true }, head: () => ({ ...pageMeta("L’équipe — Ô Cœur du Pied", "Ô Cœur du Pied, c’est une équipe : Peggy et Lucie, pédicures médicales spécialisées diplômées. Rigueur, écoute, suivi et professionnalisme, au cabinet et à domicile.", undefined, "/equipe"), scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@graph": teamMembers.map((m) => ({ "@type": "Person", name: m.name, jobTitle: "Pédicure médicale spécialisée", worksFor: { "@type": "MedicalBusiness", name: CABINET.name, url: SITE_URL } })) }) }] }), component: Equipe });
function Equipe() {
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">L’équipe</p><h1>Une équipe,<br />un même standard de soin.</h1><p className="section-description">Ô Cœur du Pied · Peggy & Lucie, pédicures médicales spécialisées</p></div></section>
    <section className="site-width section-space">
      <p>{teamPresentation}</p>
      <div className="team-grid">{teamMembers.map((member) => <article className="team-card" key={member.name}><span className="team-monogram" aria-hidden="true">{member.initial}</span><h3>{member.name}</h3><p className="team-role">Pédicure médicale spécialisée</p><p>Soins au cabinet de Meise et à domicile.</p></article>)}</div>
      <div className="team-dynamic">
        <h2>Notre dynamique de soin</h2>
        <p>{teamDynamicText}</p>
        <div className="team-pillars">{teamPillars.map((pillar) => <div className="team-pillar" key={pillar.title}><h3>{pillar.title}</h3><p>{pillar.text}</p></div>)}</div>
        <p className="mt-6">Les soins sont dispensés par des praticiennes indépendantes effectuant leurs prestations en leur nom propre.</p>
        <blockquote className="team-quote">« {teamQuote} »</blockquote>
      </div>
    </section>
    <ContactBand />
  </main>;
}
