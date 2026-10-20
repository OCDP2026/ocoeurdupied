import { createFileRoute } from "@tanstack/react-router";
import { Footprints, Heart, Sparkles } from "lucide-react";
import { ContactBand } from "@/components/site-shell";
import { careItems, pageMeta } from "@/lib/site-content";

export const Route = createFileRoute("/soins")({ head: () => pageMeta("Les soins — Ô Cœur du Pied", "Pédicure médicale, soins adaptés et prévention : découvrez l’attention portée à la santé de vos pieds chez Ô Cœur du Pied."), component: Soins });
function Soins() {
  const icons = [Footprints, Heart, Sparkles];
  return <main><section className="page-intro"><div className="site-width"><p className="eyebrow">Les soins</p><h1>La santé de vos pieds,<br />à chaque étape.</h1><p className="section-description">Une prise en charge personnalisée commence par l’écoute de vos besoins.</p></div></section><section className="site-width section-space">{careItems.map((care, index) => { const Icon = icons[index] ?? Footprints; return <article key={care.title} className="detail-row"><span className="care-icon"><Icon /></span><div><h2>{care.title}</h2><p>{care.detail}</p></div></article>; })}<p className="section-description mt-8">Ces informations sont générales et ne remplacent pas un diagnostic médical. En cas de douleur importante, de plaie ou de signe d’infection, demandez un avis médical.</p></section><ContactBand /></main>;
}