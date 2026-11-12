import { Link } from "@tanstack/react-router";
import { Menu, X, ArrowUpRight, CalendarDays, Phone } from "lucide-react";
import { CABINET } from "@/lib/site-content";
import { carePages } from "@/lib/care-pages";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import logoAsset from "@/assets/logo.png.asset.json";

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Ô Cœur du Pied — Accueil">
      <span className="brand-mark">
        <img src={logoAsset.url} alt="" width={40} height={48} />
      </span>
      <span>
        <span className="brand-name">Ô Cœur du Pied</span>
        <span className="brand-caption block">Pédicure médicale spécialisée</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const links = (
    <>
      <Link to="/" className="nav-link" onClick={() => setOpen(false)}>
        Accueil
      </Link>
      <Link to="/soins" className="nav-link" onClick={() => setOpen(false)}>
        Les soins
      </Link>
      <Link to="/approche" className="nav-link" onClick={() => setOpen(false)}>
        Notre approche
      </Link>
      <Link to="/equipe" className="nav-link" onClick={() => setOpen(false)}>
        L’équipe
      </Link>
      <Link to="/contact" className="nav-link" onClick={() => setOpen(false)}>
        Contact
      </Link>
      <Link to="/pedicure-a-domicile" className="nav-link" onClick={() => setOpen(false)}>
        À domicile
      </Link>
      <Link to="/conseils" className="nav-link" onClick={() => setOpen(false)}>
        Conseils
      </Link>
      <Link to="/tarifs" className="nav-link" onClick={() => setOpen(false)}>
        Tarifs
      </Link>
      <Link to="/faq" className="nav-link" onClick={() => setOpen(false)}>
        FAQ
      </Link>
      <Link to="/discuter-avec-ia" className="nav-link" onClick={() => setOpen(false)}>
        Discuter avec l’IA
      </Link>
      <Link to="/admin" className="nav-link" onClick={() => setOpen(false)}>
        Admin · Équipe
      </Link>
    </>
  );
  return (
    <header className="site-header">
      <div className="site-width header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Navigation principale">
          {links}
          <Button variant="medical" size="medical" asChild>
            <Link to="/rendez-vous">
              <CalendarDays />
              Prendre rendez-vous
            </Link>
          </Button>
        </nav>
        <Button className="call-mobile" variant="medical" size="sm" asChild>
          <a href={CABINET.phoneHref} aria-label={`Appeler le ${CABINET.phone}`}>
            <Phone />
            Appeler
          </a>
        </Button>
        <Button
          className="mobile-toggle"
          variant="ghost"
          size="icon"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </Button>
      </div>
      {open && (
        <nav className="mobile-nav" aria-label="Navigation mobile">
          {links}
          <Button variant="medical" size="medical" asChild>
            <Link to="/rendez-vous" onClick={() => setOpen(false)}>
              <CalendarDays />
              Prendre rendez-vous
            </Link>
          </Button>
        </nav>
      )}
    </header>
  );
}

export function ContactBand() {
  return (
    <section className="contact-band">
      <div className="site-width">
        <div>
          <h2>Faites le premier pas vers plus de confort.</h2>
          <p>Un moment dédié à vos pieds, une attention dédiée à vous.</p>
        </div>
        <Button variant="medical" size="medical" asChild>
          <Link to="/rendez-vous">
            <CalendarDays />
            Prendre rendez-vous
            <ArrowUpRight />
          </Link>
        </Button>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer site-width">
      <div className="footer-top">
        <Brand />
        <nav className="footer-nav" aria-label="Navigation de pied de page">
          <Link to="/soins">Les soins</Link>
          <Link to="/approche">Notre approche</Link>
          <Link to="/equipe">L’équipe</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/pedicure-a-domicile">Soins à domicile</Link>
          <Link to="/conseils">Conseils</Link>
          <Link to="/tarifs">Tarifs</Link>
          <Link to="/faq">FAQ</Link>
          {carePages.map((c) => (
            <Link key={c.slug} to="/soins/$slug" params={{ slug: c.slug }}>
              {c.h1.split(/[,:]/)[0] ?? c.h1}
            </Link>
          ))}
          <Link to="/discuter-avec-ia">Discuter avec l’IA</Link>
          <Link to="/gerer-rendez-vous">Gérer mon rendez-vous</Link>
          <Link to="/reglement">Règlement du cabinet & CGV</Link>
          <Link to="/admin">Admin · Espace équipe</Link>
          <Link to="/mentions-legales">Mentions légales</Link>
          <Link to="/confidentialite">Confidentialité</Link>
          <a
            href="https://share.google/wqZiQa7VoYQXDxTXB"
            target="_blank"
            rel="noopener noreferrer"
          >
            Voir nos avis sur Google ↗
          </a>
        </nav>
      </div>
      <address className="not-italic text-sm leading-7 text-muted-foreground">
        <strong className="text-foreground">{CABINET.name}</strong> — {CABINET.street}, {CABINET.postalCode} {CABINET.city}
        {" · "}Tél. : <a href={CABINET.phoneHref} className="underline">{CABINET.phone}</a>
        {" · "}E-mail : <a href={`mailto:${CABINET.email}`} className="underline">{CABINET.email}</a>
        {" · "}N° d’entreprise : {CABINET.vat}
        {" · "}Uniquement sur rendez-vous, du lundi au samedi
      </address>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Ô Cœur du Pied. Tous droits réservés.</span>
        <span>Pédicure médicale spécialisée · La santé de vos pieds au cœur de notre attention.</span>
      </div>
    </footer>
  );
}
