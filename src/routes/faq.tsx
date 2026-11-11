import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { faqItems } from "@/lib/cabinet-policy";
import { pageMeta } from "@/lib/site-content";
export const Route = createFileRoute("/faq")({
  staticData: { sitemap: true },
  head: () =>
    pageMeta(
      "Questions fréquentes — Ô Cœur du Pied",
      "Réponses sur les soins, les réservations à Meise et à domicile, les acomptes et les annulations.", undefined, "/faq"
    ),
  component: FAQ,
});
function FAQ() {
  return (
    <main>
      <section className="page-intro">
        <div className="site-width">
          <p className="eyebrow">Vos questions</p>
          <h1>Questions fréquentes</h1>
          <p className="section-description">
            Les soins, votre rendez-vous et les conditions du cabinet.
          </p>
        </div>
      </section>
      <section className="site-width section-space help-width">
        <Accordion type="single" collapsible>
          {faqItems.map((item, i) => (
            <AccordionItem value={String(i)} key={item.question}>
              <AccordionTrigger>{item.question}</AccordionTrigger>
              <AccordionContent className="leading-7 text-muted-foreground">
                {item.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <div className="help-actions">
          <Button asChild variant="medical">
            <Link to="/discuter-avec-ia">Discuter avec l’IA</Link>
          </Button>
          <Button asChild variant="medicalOutline">
            <a href="tel:+32476794309">0476 79 43 09</a>
          </Button>
        </div>
      </section>
    </main>
  );
}
