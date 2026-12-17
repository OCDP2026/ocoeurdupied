import { Link } from "@tanstack/react-router";
import { Menu, X, ArrowUpRight, CalendarDays, Phone, MessageCircle } from "lucide-react";
import { CABINET_HOURS_TEXT, CABINET } from "@/lib/site-content";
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
      <Link to="/" className="nav-link" activeOptions={{ exact: true }} onClick={() => setOpen(false)}>
        Accueil
      </Link>
      <Link to="/tarifs" className="nav-link" onClick={() => setOpen(false)}>
        Soins &amp; Tarifs
      </Link>
      <Link to="/pedicure-a-domicile" className="nav-link" onClick={() => setOpen(false)}>
        À domicile
      </Link>
      <Link to="/bons-cadeaux" className="nav-link" onClick={() => setOpen(false)}>
        Bons cadeaux
      </Link>
      <Link to="/contact" className="nav-link" onClick={() => setOpen(false)}>
        Équipe &amp; Contact
      </Link>
    </>
  );
  return (
    <header className="site-header">
      <div className="site-width header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Navigation principale">
          {links}
          <a href={CABINET.phoneHref} className="nav-link whitespace-nowrap" aria-label={`Appeler le ${CABINET.phone}`}><Phone size={16} className="inline" /> {CABINET.phone}</a>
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
              Prendre rendez-vous en ligne
            </Link>
          </Button>
          <Button variant="medicalOutline" size="medical" asChild>
            <a href={CABINET.phoneHref}>
              <Phone />
              Appeler le {CABINET.phone}
            </a>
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
          <h2>Prenons soin de vos pieds.</h2>
          <p>Au cabinet à Meise ou chez vous. Réservation en ligne à tout moment, ou par téléphone au 0476 79 43 09 {CABINET_HOURS_TEXT}.</p>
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
        <nav className="grid gap-6 text-sm sm:grid-cols-2 lg:grid-cols-4" aria-label="Navigation de pied de page">
          <div className="grid content-start gap-1.5">
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-foreground">Le cabinet</p>
            <Link to="/">Accueil</Link>
            <Link to="/approche">Notre approche</Link>
            <Link to="/equipe">L’équipe</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/faq">FAQ</Link>

          </div>
          <div className="grid content-start gap-1.5">
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-foreground">Nos soins</p>
            <Link to="/tarifs">Soins &amp; Tarifs</Link>
            {carePages.map((c) => (
              <Link key={c.slug} to="/soins/$slug" params={{ slug: c.slug }}>
                {c.h1.split(/[,:]/)[0] ?? c.h1}
              </Link>
            ))}
            <Link to="/conseils">Conseils</Link>

          </div>
          <div className="grid content-start gap-1.5">
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-foreground">À domicile & cadeaux</p>
            <Link to="/pedicure-a-domicile">Soins à domicile</Link>
            <Link to="/pedicure-a-domicile/wemmel">Pédicure à domicile à Wemmel</Link>
            <a href="/nl/pedicure-aan-huis/wemmel" hrefLang="nl" lang="nl">Nederlands</a>
            <Link to="/bons-cadeaux">Bons cadeaux et carnets</Link>

          </div>
          <div className="grid content-start gap-1.5">
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-foreground">Vos rendez-vous</p>
            <Link to="/rendez-vous">Prendre rendez-vous</Link>
            <Link to="/mes-rendez-vous">Mes rendez-vous</Link>
            <Link to="/gerer-rendez-vous">Gérer mon rendez-vous</Link>
            <Link to="/reglement">Règlement du cabinet &amp; CGV</Link>
            <Link to="/mentions-legales">Mentions légales</Link>
            <Link to="/confidentialite">Confidentialité</Link>

          </div>
        </nav>
      </div>
      <address className="not-italic text-sm leading-7 text-muted-foreground">
        <strong className="text-foreground">{CABINET.name}</strong> — {CABINET.street}, {CABINET.postalCode} {CABINET.city}
        {" · "}Tél. : <a href={CABINET.phoneHref} className="underline">{CABINET.phone}</a>
        {" · "}E-mail : <a href={`mailto:${CABINET.email}`} className="underline">{CABINET.email}</a>
        {" · "}Uniquement sur rendez-vous · Ouvert et joignable {CABINET_HOURS_TEXT}
      </address>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Ô Cœur du Pied. Tous droits réservés.</span>
        <span>La santé de vos pieds au cœur de notre attention.</span>
      </div>
    </footer>
  );
}

export function ChatButton() {
  return (
    <Button className="chat-fab" variant="medical" size="sm" asChild>
      <Link to="/discuter-avec-ia" aria-label="Poser une question à notre aide en ligne">
        <MessageCircle />
        Une question ?
      </Link>
    </Button>
  );
}
