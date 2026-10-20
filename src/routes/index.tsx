import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, CalendarDays, ShieldCheck, HeartHandshake, Footprints, Heart, Sparkles, Check, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContactBand } from "@/components/site-shell";
import { careCoverage, careItems, pageMeta, practiceIntro, specializations } from "@/lib/site-content";
import carePhoto from "@/assets/pedicure-care.jpg";

export const Route = createFileRoute("/")({
  head: () => pageMeta("Ô Cœur du Pied — Pédicure médicale spécialisée", "Ô Cœur du Pied : pédicure médicale spécialisée au cabinet et à domicile à Bruxelles et dans le Brabant flamand. Soins de précision, pieds sensibles et à risques, conseils personnalisés."),
  component: Index,
});

function Index() {
  const icons = [Footprints, Heart, Sparkles];
  return <main>
    <section className="medical-hero"><img src={carePhoto} className="hero-photo" alt="Examen attentif d’un pied par une praticienne portant des gants médicaux" width={1920} height={1152} fetchPriority="high" /><div className="hero-shade" /><div className="site-width hero-content"><p className="eyebrow">Pédicure médicale spécialisée</p><h1 className="hero-title">Ô Cœur<br />du Pied<span className="text-primary">.</span></h1><h2 className="hero-subtitle">La santé de vos pieds,<br />au cœur de mon attention.</h2><p className="hero-description">{practiceIntro[0]}</p><div className="hero-actions"><Button variant="medical" size="medical" asChild><Link to="/contact"><CalendarDays />Prendre rendez-vous<ArrowUpRight /></Link></Button><Button variant="medicalOutline" size="medical" asChild><Link to="/soins">Découvrir les soins<ArrowRight /></Link></Button></div><p className="hero-note"><ShieldCheck size={15} />Une approche professionnelle, humaine et attentive</p><p className="hero-note"><MapPin size={15} />{careCoverage}</p></div></section>
    <section className="assurance-band" aria-label="Une attention à chaque étape"><div className="site-width assurance-grid"><div className="assurance-item"><ShieldCheck /><div><h3>Rigueur clinique</h3><p>Protocoles d’hygiène et de stérilisation</p></div></div><div className="assurance-item"><HeartHandshake /><div><h3>Écoute & bienveillance</h3><p>Vos besoins au centre du soin</p></div></div><div className="assurance-item"><Footprints /><div><h3>Soin sur-mesure</h3><p>Un soulagement durable, votre mobilité préservée</p></div></div></div></section>
    <section className="site-width section-space"><div className="section-heading"><div><p className="eyebrow">Les soins</p><h2 className="section-title">À chaque pied, une attention particulière.</h2><p className="section-description">Du soin médical à la prévention, une prise en charge attentive<br className="hidden md:block" /> pour la santé et le confort de vos pieds.</p></div><Button asChild variant="link" className="px-0 text-xs"><Link to="/soins">Tous les soins<ArrowRight /></Link></Button></div><div className="care-grid">{careItems.map((care, index) => { const Icon = icons[index] ?? Footprints; return <Link to="/soins" key={care.title} className="care-card"><span className="care-icon"><Icon /></span><h3>{care.title}</h3><p>{care.summary}</p><span className="care-link">En savoir plus<ArrowRight size={14} /></span></Link>; })}</div><div className="spec-wrap"><p className="eyebrow">Spécialisations</p><div className="spec-list">{specializations.map((name) => <span className="spec-item" key={name}><Check size={13} />{name}</span>)}</div></div></section>
    <section className="approach-band section-space"><div className="site-width approach-layout"><img className="approach-photo" src={carePhoto} alt="Soin du pied dans un cadre médical clair" loading="lazy" width={1920} height={1152} /><div className="approach-copy"><p className="eyebrow">Mon approche</p><h2 className="section-title">Prendre soin de vos pieds.<br />Prendre le temps de vous écouter.</h2><p>{practiceIntro[1]}</p><p className="flex items-center gap-2"><Check size={16} className="text-primary" />Une attention à la personne, pas seulement à ses pieds.</p><Button variant="link" className="mt-5 px-0 text-xs" asChild><Link to="/approche">Découvrir mon approche<ArrowRight /></Link></Button></div></div></section>
    <ContactBand />
  </main>;
}
