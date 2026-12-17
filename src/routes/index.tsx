import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, CalendarDays, ShieldCheck, HeartHandshake, Footprints, Heart, Sparkles, Check, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContactBand } from "@/components/site-shell";
import { carePages } from "@/lib/care-pages";
import { CABINET_HOURS, CABINET_HOURS_TEXT, CABINET, SITE_URL, careCoverage, careItems, pageMeta, practiceIntro, SHARE_IMAGE, specializations } from "@/lib/site-content";
import carePhoto from "@/assets/pedicure-care.webp";
import logoAsset from "@/assets/logo.png.asset.json";

// Horaires : ceux de la fiche Google (CABINET_HOURS).
const localBusinessJsonLd = {
  "@context": "https://schema.org", "@type": "HealthAndBeautyBusiness", "@id": `${SITE_URL}/#cabinet`,
  name: CABINET.name, url: `${SITE_URL}/`, telephone: "+32476794309", email: CABINET.email, logo: logoAsset.url, image: SHARE_IMAGE,
  address: { "@type": "PostalAddress", streetAddress: CABINET.street, postalCode: CABINET.postalCode, addressLocality: CABINET.city, addressCountry: "BE" },
  areaServed: [{ "@type": "AdministrativeArea", name: "Région de Bruxelles-Capitale" }, { "@type": "AdministrativeArea", name: "Brabant flamand" }],
  priceRange: "50 € – 60 €",
  description: "Uniquement sur rendez-vous.",
  openingHoursSpecification: CABINET_HOURS.map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: h.schema, opens: h.opens, closes: h.closes })),
  sameAs: [CABINET.googleUrl],
};

// Extraits d’avis Google réels (choisis le 13/12/2026, sans lien : les avis se laissent uniquement via le QR code au cabinet).
const testimonials = [
  { text: "Je vous le recommande, vous pouvez faire vos soins au cabinet ou elles se déplacent à domicile à votre convenance. Elles sont hyper professionnelles.", author: "Rachida" },
  { text: "Excellents soins. Grande professionnalité. Et… avec le sourire.", author: "Monik D." },
  { text: "Très content de la pédicure. À conseiller…", author: "Rocco A." },
  { text: "Zeer professioneel! (Très professionnel !)", author: "Kat" },
];
/** Extraits courts affichés juste sous les deux boutons de l’accueil (avis Google réels). */
const heroReviews = [
  { text: "Vous pouvez faire vos soins au cabinet ou elles se déplacent à domicile à votre convenance. Elles sont hyper professionnelles.", author: "Rachida" },
  { text: "Excellents soins. Grande professionnalité. Et… avec le sourire.", author: "Monik D." },
  { text: "Zeer professioneel! (Très professionnel)", author: "Kat" },
];

export const Route = createFileRoute("/")({
  staticData: { sitemap: true }, head: () => ({ ...pageMeta("Pédicure médicale spécialisée à Meise et environs | Ô Cœur du Pied", "Pédicure médicale spécialisée à Meise, au cabinet ou à domicile à Bruxelles et dans le Brabant flamand : ongles incarnés, cors, pieds diabétiques et seniors.", SHARE_IMAGE, "/"), scripts: [{ type: "application/ld+json", children: JSON.stringify(localBusinessJsonLd) }] }),
  component: Index,
});

function Index() {
  const icons = [Footprints, Heart, Sparkles];
  return <main>
    <section className="medical-hero"><img src={carePhoto} className="hero-photo" alt="Examen attentif d’un pied par une praticienne portant des gants médicaux" width={1920} height={1152} fetchPriority="high" /><div className="hero-shade" /><div className="site-width hero-content"><p className="eyebrow">Cabinet à Meise · Soins à domicile</p><p className="hero-title" aria-hidden="true">Ô Cœur<br />du Pied<span className="text-primary">.</span></p><h1 className="hero-subtitle">Pédicure médicale spécialisée à Meise et environs, au cabinet ou à domicile</h1><p className="hero-description">Des soins précis et personnalisés, une écoute attentive.<br />Pour retrouver le confort, pas après pas.</p><div className="grid gap-3 sm:grid-cols-2" style={{marginTop:"1.25rem"}}>
  <a href="/rendez-vous?location=cabinet" className="flex flex-col gap-1 rounded-lg bg-primary p-4 text-primary-foreground no-underline shadow-sm hover:opacity-95"><span className="flex items-center gap-2 text-lg font-semibold"><CalendarDays size={20} />Je viens au cabinet · 50 €</span><span className="text-sm opacity-90">Eeuwfeestlaan 6, 1860 Meise</span><span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold underline">Choisir mon créneau au cabinet<ArrowUpRight size={16} /></span></a>
  <a href="/rendez-vous?location=domicile" className="flex flex-col gap-1 rounded-lg border-2 border-primary bg-background p-4 no-underline shadow-sm hover:bg-secondary/30"><span className="flex items-center gap-2 text-lg font-semibold"><MapPin size={20} />La praticienne vient chez moi · 60 €</span><span className="text-sm opacity-80">Meise et alentours, Bruxelles et Brabant flamand</span><span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold underline">Choisir mon créneau à domicile<ArrowUpRight size={16} /></span></a>
</div>
<ul className="m-0 mt-3 grid list-none gap-2 p-0 sm:grid-cols-3" aria-label="Extraits d’avis Google">{heroReviews.map((r) => <li key={r.author} className="rounded-md border border-border bg-background/80 p-3 text-sm"><span aria-label="5 étoiles sur 5" className="text-amber-500">★★★★★</span><span className="block">« {r.text} »</span><span className="block text-xs opacity-70">{r.author}, avis Google</span></li>)}</ul><p className="hero-note"><CalendarDays size={15} />Réservation en ligne à tout moment. Par téléphone au{" "}<a href="tel:+32476794309" className="underline">0476 79 43 09</a>{" "}{CABINET_HOURS_TEXT}</p><p className="hero-note"><Footprints size={15} />Carnets de 3 ou 5 soins à prix réduit : <Link to="/bons-cadeaux" className="underline">pour vous ou à offrir</Link> · Valables 2 ans — 1er rendez-vous à prendre dans les 30 jours suivant l’achat</p><p className="hero-note"><ShieldCheck size={15} />Une approche professionnelle, humaine et attentive</p><p className="hero-note"><MapPin size={15} />{careCoverage}</p></div></section>
    <section className="site-width section-space help-width care-article" aria-labelledby="avis-title">
      <h2 id="avis-title">Ce que disent nos patients</h2>
      {testimonials.filter((t) => !heroReviews.some((h) => h.author === t.author)).map((t) => <blockquote key={t.author} className="border-l-4 border-primary pl-4 my-4"><p>« {t.text} »</p><footer className="text-sm text-muted-foreground">— {t.author}</footer></blockquote>)}
    </section>
    <section className="site-width" aria-label="Bons cadeaux et carnets de soins" style={{paddingTop:"1.25rem"}}><Link to="/bons-cadeaux" className="block rounded-lg border border-border p-4 text-center font-semibold no-underline hover:underline">🎁 Bons cadeaux et carnets de soins : un soin de pédicure médicale spécialisée à offrir ou à vous offrir. Dès 50 €, carnets de 3 ou 5 soins à prix réduit (valables 2 ans — 1er rendez-vous à prendre dans les 30 jours suivant l’achat) →</Link></section>
    <section className="assurance-band" aria-label="Une attention à chaque étape"><div className="site-width assurance-grid"><div className="assurance-item"><ShieldCheck /><div><h3>Rigueur clinique</h3><p>Protocoles d’hygiène et de stérilisation</p></div></div><div className="assurance-item"><HeartHandshake /><div><h3>Écoute & bienveillance</h3><p>Vos besoins au centre du soin</p></div></div><div className="assurance-item"><Footprints /><div><h3>Soin sur-mesure</h3><p>Un soulagement durable, votre mobilité préservée</p></div></div></div></section>
    <section className="site-width section-space help-width care-article" aria-labelledby="intro-title">
      <h2 id="intro-title">Bienvenue chez Ô Cœur du Pied</h2>
      <p>Ô Cœur du Pied est une équipe de pédicures médicales spécialisées qui vous accueille au cabinet situé à Meise ou se déplace à votre domicile à Bruxelles et dans le Brabant flamand. Chaque soin commence par un moment d’écoute pour comprendre votre santé, votre quotidien et l'origine de vos inconforts.</p>
      <p>Nous prenons soin de la peau et des ongles de vos pieds avec douceur et des instruments stérilisés. Nos soins les plus demandés :</p>
      <ul>{carePages.map((c) => <li key={c.slug}><Link to="/soins/$slug" params={{ slug: c.slug }}>{c.h1}</Link></li>)}</ul>
      <p>Nos soins s’adressent aux adultes, aux enfants, aux sportifs et tout particulièrement aux personnes dont les pieds demandent plus d’attention : seniors, personnes diabétiques ou suivant un traitement qui fragilise la peau. Si vous avez du mal à vous déplacer, nous venons chez vous avec tout le matériel nécessaire. Consultez nos <Link to="/tarifs">tarifs</Link> et nos <Link to="/faq">questions fréquentes</Link>.</p>
      <div className="help-actions"><Button variant="medical" size="medical" asChild><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button></div>
    </section>
    <section className="site-width section-space"><div className="section-heading"><div><p className="eyebrow">Les soins</p><h2 className="section-title">À chaque pied, une attention particulière.</h2><p className="section-description">Du soin médical à la prévention, une prise en charge attentive<br className="hidden md:block" /> pour la santé et le confort de vos pieds.</p></div><Button asChild variant="link" className="px-0 text-xs"><Link to="/soins">Tous les soins<ArrowRight /></Link></Button></div><div className="care-grid">{careItems.map((care, index) => { const Icon = icons[index] ?? Footprints; return <Link to="/soins" key={care.title} className="care-card"><span className="care-icon"><Icon /></span><h3>{care.title}</h3><p>{care.summary}</p><span className="care-link">En savoir plus<ArrowRight size={14} /></span></Link>; })}</div><div className="spec-wrap"><p className="eyebrow">Spécialisations</p><div className="spec-list">{specializations.map((name) => <span className="spec-item" key={name}><Check size={13} />{name}</span>)}</div></div></section>
    <section className="approach-band section-space"><div className="site-width approach-layout"><img className="approach-photo" src={carePhoto} alt="Soin du pied dans un cadre médical clair" loading="lazy" width={1920} height={1152} /><div className="approach-copy"><p className="eyebrow">Notre approche</p><h2 className="section-title">Prendre soin de vos pieds.<br />Prendre le temps de vous écouter.</h2><p>{practiceIntro[0]}</p><p className="flex items-center gap-2"><Check size={16} className="text-primary" />Une attention à la personne, pas seulement à ses pieds.</p><Button variant="link" className="mt-5 px-0 text-xs" asChild><Link to="/approche">Découvrir notre approche<ArrowRight /></Link></Button></div></div></section>
    <ContactBand />
  </main>;
}
