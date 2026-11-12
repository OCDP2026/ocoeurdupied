import { createFileRoute } from "@tanstack/react-router";
import { HeartHandshake, ShieldCheck, Footprints } from "lucide-react";
import { ContactBand } from "@/components/site-shell";
import { commitment, pageMeta, practiceIntro, SHARE_IMAGE } from "@/lib/site-content";
import carePhoto from "@/assets/pedicure-care.webp";

export const Route = createFileRoute("/approche")({ staticData: { sitemap: true }, head: () => pageMeta("Notre approche — Ô Cœur du Pied", "Diplômées et passionnées par la santé du pied : rigueur clinique, protocoles d’hygiène et de stérilisation, écoute attentive et intervention sur-mesure au cabinet ou à domicile.", SHARE_IMAGE, "/approche"), component: Approche });
function Approche() {
  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Notre approche</p><h1>Le soin commence<br />par l’écoute.</h1><p className="section-description">Ô Cœur du Pied · Pédicure médicale spécialisée au cabinet et à domicile</p></div></section>
    <section className="site-width section-space"><div className="approach-layout"><div className="approach-copy"><h2 className="section-title">Vos pieds vous accompagnent.<br />Ils méritent toute notre attention.</h2>{practiceIntro.map((paragraph) => <p key={paragraph.slice(0, 24)}>{paragraph}</p>)}</div><img src={carePhoto} className="approach-photo" alt="Observation du pied avec des gants médicaux" width={1920} height={1152} loading="lazy" /></div><div className="care-grid mt-14">{[{ Icon: HeartHandshake, title: "Vous écouter", text: "Comprendre votre gêne, vos habitudes et vos attentes avant le soin." }, { Icon: ShieldCheck, title: "Rigueur clinique", text: "Stricte observation des protocoles d’hygiène et de stérilisation du matériel." }, { Icon: Footprints, title: "Préserver votre mobilité", text: "Une intervention sur-mesure pour un soulagement durable au quotidien." }].map(({ Icon, title, text }) => <article className="care-card" key={title}><span className="care-icon"><Icon /></span><h3>{title}</h3><p>{text}</p></article>)}</div><p className="pull-quote">{commitment}</p></section>
    <ContactBand />
  </main>;
}
