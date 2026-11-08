import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Footprints, Heart, Sparkles, Stethoscope, HeartPulse, Home, Clock } from "lucide-react";
import { ContactBand } from "@/components/site-shell";
import { Button } from "@/components/ui/button";
import { specializationEducation } from "@/lib/specialization-education";
import { specializationImages } from "@/lib/specialization-images";
import { careItems, careCoverage, commitment, expertiseItems, pageMeta, sessionSteps, specializationDetails, techniqueNote, techniques } from "@/lib/site-content";

export const Route = createFileRoute("/soins")({ staticData: { sitemap: true }, head: () => pageMeta("Les soins — Ô Cœur du Pied", "Pédicure médicale au cabinet et à domicile : déroulé d’une séance, prestations et techniques (ongles incarnés, cors et durillons, pied diabétique, orthonyxie, pansements) à Bruxelles et dans le Brabant flamand."), component: Soins });
function Soins() {
  const icons = [Footprints, Heart, Sparkles];
  const expertiseIcons = [Stethoscope, HeartPulse, Sparkles, Home];
  const [openSpec, setOpenSpec] = useState<string | null>(null);
  const education = openSpec ? specializationEducation[openSpec] : undefined;
  const linkedText = (text: string) => text.split(/(https:\/\/[^\s)]+|\/guide-pieds-a-risques\.pdf)/g).map((part, index) => {
    if (!part.startsWith("https://") && part !== "/guide-pieds-a-risques.pdf") return part;
    const href = part.replace(/[.,;]+$/, "");
    return <a key={index} className="help-link" href={href} target={href.startsWith("https://") ? "_blank" : undefined} rel="noopener noreferrer">{href.includes("somobilityortho") ? "So Mobility Ortho" : href.includes("doctoranytime") ? "Consulter la liste des dermatologues" : "Télécharger le guide (PDF)"}</a>;
  });
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Les soins</p><h1>La santé de vos pieds,<br />à chaque étape.</h1><p className="section-description">{careCoverage}</p></div></section>
    <section className="site-width section-space">{careItems.map((care, index) => { const Icon = icons[index] ?? Footprints; return <article key={care.title} className="detail-row"><span className="care-icon"><Icon /></span><div><h2>{care.title}</h2><p>{care.detail}</p></div></article>; })}<p className="section-description mt-8">Ces informations sont générales et ne remplacent pas un diagnostic médical. En cas de douleur importante, de plaie ou de signe d’infection, demandez un avis médical.</p></section>
    <section className="approach-band section-space"><div className="site-width"><p className="eyebrow">Déroulé d’une séance</p><h2 className="section-title">Un soin structuré,<br />à chaque étape.</h2><div className="step-grid">{sessionSteps.map((step, index) => <article className="step-card" key={step.title}><span className="step-num">{index + 1}</span><h3>{step.title}</h3><p>{step.text}</p></article>)}</div></div></section>
    <section className="site-width section-space"><p className="eyebrow">Prestations & techniques</p><h2 className="section-title">Chaque geste,<br />son indication.</h2><div className="tech-grid">{techniques.map((item) => <article className="tech-card" key={item.title}>{"image" in item && item.image ? <img className="tech-image" src={item.image} alt={item.title} loading="lazy" width={1024} height={640} /> : null}<span className="tech-duration"><Clock size={12} />{item.duration}</span><h3>{item.title}</h3><p>{linkedText(item.text)}</p>{item.details?.map((detail) => <p key={detail} className="mt-4">{linkedText(detail)}</p>)}{"links" in item && item.links?.map((link) => <p key={link.href}><a className="help-link" href={link.href} target={link.href.startsWith("https://") ? "_blank" : undefined} rel="noopener noreferrer">{link.label}</a></p>)}</article>)}</div><p className="tech-note">{techniqueNote}</p></section>
    <section className="approach-band section-space"><div className="site-width"><p className="eyebrow">Domaines d’expertise</p><h2 className="section-title">Des soins ciblés,<br />une précision à chaque geste.</h2><div className="expertise-grid">{expertiseItems.map((item, index) => { const Icon = expertiseIcons[index] ?? Stethoscope; return <article className="expertise-card" key={item.title}><span className="care-icon"><Icon /></span><h3>{item.title}</h3><p>{item.text}</p></article>; })}</div><div className="spec-wrap"><p className="eyebrow">Spécialisations</p><div className="spec-list">{specializationDetails.map((spec) => <Button variant="medicalOutline" type="button" className="spec-item spec-toggle" key={spec.name} aria-expanded={openSpec === spec.name} aria-controls="specialization-detail" onClick={() => setOpenSpec(openSpec === spec.name ? null : spec.name)}>{specializationImages[spec.name] && <img className="spec-thumbnail" src={specializationImages[spec.name]} alt="" loading="lazy" width={1024} height={640} />}<span>{spec.name}</span></Button>)}</div>{openSpec && education && <div id="specialization-detail" className="spec-detail" aria-live="polite">{specializationImages[openSpec] && <img className="spec-detail-image" src={specializationImages[openSpec]} alt={`Illustration : ${openSpec}`} loading="lazy" width={1024} height={640} />}<h3>{openSpec}</h3>{[{ title: "Qu’est-ce que c’est ?", text: education.definition }, { title: "Comment le reconnaître ?", text: education.signs }, { title: "Que surveiller ?", text: education.watch }, { title: "Comment le prendre en charge ?", text: education.care }].map((section) => <div className="mt-4" key={section.title}><h3>{section.title}</h3><p>{section.text}</p></div>)}</div>}</div><p className="pull-quote">{commitment}</p></div></section>
    <ContactBand />
  </main>;
}
