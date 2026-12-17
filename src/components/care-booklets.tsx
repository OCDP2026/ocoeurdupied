import { Gift, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";

/** « Nos Carnets de suivi de soins » : texte validé par Sophie le 17/12/2026 (pages Bons cadeaux et Soins & Tarifs). */
const booklets = [
  {
    title: "Carnet de 3 soins",
    tagline: "Le suivi régulier",
    text: "Idéal pour maintenir des pieds confortables toute l'année. Trois rendez-vous de pédicure médicale spécialisée (ongles épais ou incarnés, cors, durillons, crevasses, suivi des pieds sensibles ou diabétiques) à utiliser à votre rythme.",
    lines: [
      { place: "Au cabinet à Meise", price: "140 €", note: "au lieu de 150 € — vous économisez 10 €", offer: "cab-3" },
      { place: "À domicile (Meise & environs)", price: "170 €", note: "au lieu de 180 € — vous économisez 10 €, frais de stationnement éventuels en plus", offer: "dom-3" },
    ],
  },
  {
    title: "Carnet de 5 soins",
    tagline: "La tranquillité durable",
    text: "Notre formule la plus complète pour les patients réguliers et les seniors. Cinq soins de pédicure médicale spécialisée pour un suivi continu, en douceur et sans mauvaise surprise sur votre budget. Parfait pour un accompagnement sur l'année ou pour offrir un vrai confort à un parent âgé.",
    lines: [
      { place: "Au cabinet à Meise", price: "225 €", note: "au lieu de 250 € — –10 %", offer: "cab-5" },
      { place: "À domicile (Meise & environs)", price: "270 €", note: "au lieu de 300 € — –10 %, frais de stationnement éventuels en plus", offer: "dom-5" },
    ],
  },
] as const;

export function CareBooklets() {
  return (
    <section className="grid gap-4" aria-labelledby="carnets-title">
      <h2 id="carnets-title" className="m-0">Nos Carnets de suivi de soins</h2>
      <p className="m-0">Prendre soin de ses pieds régulièrement est le meilleur moyen d'éviter les douleurs, les ongles incarnés et l'inconfort au quotidien. Pour vous offrir un suivi serein au cabinet à Meise ou chez vous — ou pour soulager un proche sur la durée — nous avons créé des carnets de 3 et 5 soins à tarif avantageux.</p>
      <p className="m-0 font-semibold">Validité de 2 ans · 1er rendez-vous à prendre dans les 30 jours suivant l'achat · Prise de rendez-vous simple en ligne ou par téléphone au <a href="tel:+32476794309">0476 79 43 09</a>.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {booklets.map((b) => (
          <article key={b.title} className="grid gap-3 rounded-lg border border-border p-4">
            <h3 className="m-0">{b.title} <span className="font-normal opacity-80">({b.tagline})</span></h3>
            <p className="m-0">{b.text}</p>
            <ul className="m-0 grid gap-3 pl-0" style={{ listStyle: "none" }}>
              {b.lines.map((l) => (
                <li key={l.offer} className="grid gap-2 rounded-md bg-secondary/20 p-3">
                  <span><strong>{l.place} : {l.price}</strong> <span className="opacity-80">({l.note})</span></span>
                  <Button asChild variant="medical" size="medical"><a href={`/bons-cadeaux?offre=${l.offer}#commander`}><Gift />Commander ce carnet</a></Button>
                </li>
              ))}
            </ul>
            <p className="m-0 text-sm">ou appelez-nous au <a href="tel:+32476794309"><Phone size={14} className="inline" /> 0476 79 43 09</a>.</p>
          </article>
        ))}
      </div>
      <div className="rounded-lg border-2 border-primary p-4">
        <h3 className="mt-0">Simple, souple et sans engagement</h3>
        <ul className="mb-0">
          <li><strong>Comment réserver chaque séance ?</strong> En ligne sur <a href="/rendez-vous">ocoeurdupied.be/rendez-vous</a> ou par téléphone au <a href="tel:+32476794309">0476 79 43 09</a>, en indiquant simplement le numéro de votre carnet.</li>
          <li><strong>Validité :</strong> 2 ans à partir de la date d'achat ; 1er rendez-vous à prendre dans les 30 jours suivant l'achat. Non échangeable contre de l'argent. Non remboursable, sauf droit de rétractation légal de 14 jours après l'achat en ligne si aucun soin n'a été utilisé.</li>
        </ul>
      </div>
    </section>
  );
}
