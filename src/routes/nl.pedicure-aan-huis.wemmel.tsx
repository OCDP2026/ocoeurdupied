import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CABINET, pageMeta, SHARE_IMAGE, SITE_URL } from "@/lib/site-content";

// Nederlandstalige pagina Wemmel (goedgekeurd door Sophie op 13/12/2026).
const TITLE = "Medische pedicure aan huis in Wemmel (1780) | Ô Cœur du Pied";
const DESC = "Gespecialiseerde medische pedicure aan huis in Wemmel: dikke of ingegroeide nagels, likdoorns, eelt, diabetische voeten. 60 € aan huis. Praktijk vlakbij in Meise.";

export const Route = createFileRoute("/nl/pedicure-aan-huis/wemmel")({
  staticData: { sitemap: true },
  head: () => {
    const base = pageMeta(TITLE, DESC, SHARE_IMAGE, "/nl/pedicure-aan-huis/wemmel");
    return { ...base, links: [...base.links, { rel: "alternate", hrefLang: "nl-BE", href: `${SITE_URL}/nl/pedicure-aan-huis/wemmel` }, { rel: "alternate", hrefLang: "fr-BE", href: `${SITE_URL}/pedicure-a-domicile/wemmel` }] };
  },
  component: Page,
});

function Page() {
  return <main lang="nl">
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Pedicure aan huis</p><h1>Gespecialiseerde medische pedicure aan huis in Wemmel (1780)</h1><p className="section-description">Praktijk vlakbij in Meise · <a href="/pedicure-a-domicile/wemmel" hrefLang="fr" lang="fr">Français</a></p></div></section>
    <article className="site-width section-space help-width care-article">
      <p>Ô Cœur du Pied komt bij u thuis in Wemmel voor uw verzorging door een gespecialiseerde medische pedicure. Onze praktijk ligt vlakbij, in Meise: we komen regelmatig in Wemmel, zodat we vlot een afspraak aan huis kunnen vinden.</p>
      <p><strong>Onze verzorgingen aan huis:</strong> dikke of ingegroeide nagels, likdoorns en eelt, droge hielen en kloven, voeten van senioren, diabetische en gevoelige voeten.</p>
      <p><strong>Tarief:</strong> 60 € aan huis (eventuele parkeerkosten extra). 50 € in onze praktijk in Meise.</p>
      <p><strong>Woonzorgcentrum of serviceflat in Wemmel?</strong> Bel ons op <a href={CABINET.phoneHref}>{CABINET.phone}</a>: we bekijken samen met u en de instelling wat mogelijk is.</p>
      <p><strong>Ook in de buurt:</strong> Meise, Strombeek-Bever, Grimbergen, Jette en Laken.</p>
      <div className="help-actions"><Button asChild variant="medical" size="medical"><a href="/rendez-vous"><CalendarDays />Afspraak maken</a></Button><Button asChild variant="medicalOutline" size="medical"><a href={CABINET.phoneHref}><Phone />Bellen</a></Button></div>
      <p>Lees ons artikel: <a href="/nl/advies/pedicure-aan-huis-wemmel">een gespecialiseerde medische pedicure die bij u thuis komt in Wemmel</a>.</p>
    </article>
  </main>;
}
