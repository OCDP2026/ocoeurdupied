import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CABINET, pageMeta, SHARE_IMAGE, SITE_URL } from "@/lib/site-content";

// Nederlandstalig artikel Wemmel (goedgekeurd door Sophie op 13/12/2026).
const TITLE = "Gespecialiseerde medische pedicure aan huis in Wemmel | Ô Cœur du Pied";
const DESC = "Een gespecialiseerde medische pedicure komt bij u thuis in Wemmel: dikke nagels, eelt, likdoorns, diabetische voeten. 60 € aan huis. Afspraak online of op 0476 79 43 09.";

export const Route = createFileRoute("/nl/advies/pedicure-aan-huis-wemmel")({
  staticData: { sitemap: true },
  head: () => {
    const base = pageMeta(TITLE, DESC, SHARE_IMAGE, "/nl/advies/pedicure-aan-huis-wemmel");
    return { ...base, links: [...base.links, { rel: "alternate", hrefLang: "nl-BE", href: `${SITE_URL}/nl/advies/pedicure-aan-huis-wemmel` }, { rel: "alternate", hrefLang: "fr-BE", href: `${SITE_URL}/conseils/pedicure-a-domicile-wemmel` }] };
  },
  component: Page,
});

function Page() {
  return <main lang="nl">
    <section className="page-intro"><div className="site-width"><p className="eyebrow"><a href="/nl/pedicure-aan-huis/wemmel">Pedicure aan huis in Wemmel</a></p><h1>Een gespecialiseerde medische pedicure die bij u thuis komt in Wemmel</h1><p className="section-description"><a href="/conseils/pedicure-a-domicile-wemmel" hrefLang="fr" lang="fr">Français</a></p></div></section>
    <article className="site-width section-space help-width care-article">
      <p>Woont u in Wemmel en laat u zich liever thuis verzorgen? Worden uw nagels dik en moeilijk te knippen, hindert eelt in uw schoenen, of zoekt u een oplossing voor een ouder die minder buitenkomt? Onze gespecialiseerde medische pedicure komt bij u thuis, met al het gesteriliseerde materiaal.</p>
      <h2>Voor wie?</h2>
      <p>Senioren die comfortabel willen blijven stappen, mensen met diabetes of een kwetsbare bloedsomloop, mensen die herstellen van een operatie, families die zorg regelen voor een ouder die alleen woont, en iedereen die de rust van een verzorging thuis verkiest.</p>
      <h2>Hoe verloopt het bezoek?</h2>
      <p>U maakt een afspraak online of telefonisch. Wij brengen het gesteriliseerde materiaal mee; u zorgt voor een stevige stoel, goed licht en een propere handdoek. We luisteren eerst naar uw klachten, bekijken uw voeten en voeren dan de verzorging uit. Tot slot krijgt u eenvoudige tips voor tussen twee bezoeken. Reken op ongeveer een uur.</p>
      <h2>Tarief</h2>
      <p>60 € aan huis, eventuele parkeerkosten extra. Betaling na de verzorging, cash of via een app (Bancontact, Payconiq of QR-code).</p>
      <div className="help-actions"><Button asChild variant="medical" size="medical"><a href="/rendez-vous"><CalendarDays />Afspraak maken</a></Button></div>
      <p>Tel. <a href={CABINET.phoneHref}>{CABINET.phone}</a></p>
    </article>
  </main>;
}
