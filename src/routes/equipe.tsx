import { createFileRoute } from "@tanstack/react-router";
import { ContactBand } from "@/components/site-shell";
import { pageMeta, teamIntroText, teamMembers, teamQuote } from "@/lib/site-content";

export const Route = createFileRoute("/equipe")({ head: () => pageMeta("L’équipe — Ô Cœur du Pied", "Ô Cœur du Pied réunit Peggy et Lucie, pédicures médicales spécialisées diplômées : un même standard de soin, une même exigence d’hygiène et une écoute attentive, au cabinet et à domicile."), component: Equipe });
function Equipe() {
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">L’équipe</p><h1>Deux praticiennes,<br />un même standard de soin.</h1><p className="section-description">Ô Cœur du Pied · Peggy & Lucie, pédicures médicales spécialisées</p></div></section>
    <section className="site-width section-space"><p>Peggy et Lucie exercent au sein d’Ô Cœur du Pied selon le même protocole et la même exigence de qualité : celui qui vous est présenté sur ce site vaut pour chacune d’elles, au cabinet comme à domicile.</p><div className="team-grid">{teamMembers.map((member) => <article className="team-card" key={member.name}><span className="team-monogram" aria-hidden="true">{member.initial}</span><h3>{member.name}</h3><p className="team-role">Pédicure médicale spécialisée</p><p>{teamIntroText}</p><blockquote className="team-quote">« {teamQuote} »</blockquote></article>)}</div></section>
    <ContactBand />
  </main>;
}
