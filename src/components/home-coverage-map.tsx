import { Link } from "@tanstack/react-router";
import { MapPin, Phone } from "lucide-react";
import { homeSectors, publicSectorLabel, type HomeSector } from "@/lib/home-sectors";
import { CABINET_HOURS_TEXT } from "@/lib/site-content";

/** Carte schématique des secteurs desservis à domicile autour du cabinet de Meise (idée Gemini, 17/12/2026). */
const layout: Array<{ zone: string; short: string; col: number; row: number }> = [
  { zone: "Z2", short: "Meise · Grimbergen · Wemmel", col: 2, row: 1 },
  { zone: "Z3", short: "Vilvoorde · Zaventem · Schaerbeek · Evere", col: 3, row: 1 },
  { zone: "Z4", short: "Asse · Dilbeek · Zellik", col: 1, row: 2 },
  { zone: "Z1", short: "Jette · Laeken · Ganshoren · Koekelberg", col: 2, row: 2 },
  { zone: "Z5", short: "Woluwe · Etterbeek · Kraainem · Tervuren", col: 3, row: 2 },
  { zone: "Z7", short: "Halle · Beersel · Sint-Pieters-Leeuw", col: 1, row: 3 },
  { zone: "Z6", short: "Anderlecht · Uccle · Ixelles · Forest", col: 2, row: 3 },
  { zone: "Z8", short: "Rhode-Saint-Genèse · Hoeilaart · Overijse", col: 3, row: 3 },
];

function sectorOf(zone: string): HomeSector | undefined {
  return homeSectors.find((s) => s.name.startsWith(`${zone} `) || s.name.startsWith(`${zone}:`));
}

export function HomeCoverageMap() {
  return (
    <section className="grid gap-4" aria-labelledby="communes-desservies">
      <h2 id="communes-desservies" className="m-0">Communes desservies à domicile</h2>
      <p className="m-0">Nous venons chez vous dans 8 secteurs autour de notre cabinet de Meise, à Bruxelles et dans le Brabant flamand. Cliquez sur un secteur pour voir toutes ses communes.</p>
      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }} role="list" aria-label="Carte schématique des secteurs">
        {layout.map((z) => {
          const s = sectorOf(z.zone);
          const isCabinet = z.zone === "Z2";
          const tile = (
            <>
              <span className="text-xs font-semibold uppercase tracking-wide opacity-70">{isCabinet ? "★ Cabinet" : "Secteur"}</span>
              <strong className="text-sm leading-snug">{z.short}</strong>
              {z.zone === "Z1" && <span className="text-xs opacity-80">Bruxelles centre (1000) et Saint-Josse (1210) : sur appel</span>}
            </>
          );
          return (
            <div key={z.zone} role="listitem" style={{ gridColumn: z.col, gridRow: z.row }}>
              {s ? (
                <Link to="/pedicure-a-domicile/$commune" params={{ commune: s.slug }} className={`flex h-full flex-col gap-1 rounded-lg border p-3 no-underline hover:underline ${isCabinet ? "border-primary bg-primary/10" : "border-border bg-secondary/20"}`}>{tile}</Link>
              ) : <div className="flex h-full flex-col gap-1 rounded-lg border border-border p-3">{tile}</div>}
            </div>
          );
        })}
      </div>
      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer font-semibold">Liste complète des communes et codes postaux</summary>
        <ul className="mt-3 grid gap-2">
          {homeSectors.map((s) => <li key={s.slug}><Link to="/pedicure-a-domicile/$commune" params={{ commune: s.slug }}>{publicSectorLabel(s)}</Link> : {s.codes.join(", ")}</li>)}
        </ul>
      </details>
      <p className="m-0 rounded-lg border border-border p-3"><MapPin size={16} className="inline" /> <strong>Votre commune n’y figure pas ?</strong> Appelez-nous au <a href="tel:+32476794309"><Phone size={14} className="inline" /> 0476 79 43 09</a>, {CABINET_HOURS_TEXT} : nous regardons ensemble ce qui est possible.</p>
    </section>
  );
}

/** Consigne domicile, texte de Sophie (17/12/2026), à placer juste sous les boutons de prise de rendez-vous. */
export function HomeVisitChecklist({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "booking-hint wide" : "rounded-lg border border-border p-4"}>
      <strong>Nous préparons votre visite à domicile en toute simplicité</strong>
      <p className="mt-2 mb-2">Nous intervenons à Meise et dans les communes voisines (Grimbergen, Wemmel, Wolvertem, Strombeek-Bever, Jette, Laeken, Vilvoorde, Asse, Dilbeek, Merchtem, Ganshoren, Koekelberg, Berchem-Sainte-Agathe) avec tout le matériel nécessaire.</p>
      <p className="mb-2">Pour que notre passage se déroule dans les meilleures conditions dès notre arrivée, merci de nous préciser lors de votre réservation en ligne ou par téléphone (<a href="tel:+32476794309">0476 79 43 09</a>) :</p>
      <ul className="m-0 grid gap-1 pl-5">
        <li><strong>L'accès :</strong> étage, code d'entrée ou nom sur la sonnette.</li>
        <li><strong>Le stationnement :</strong> possibilité de se garer à proximité (les éventuels frais de stationnement payant restent à charge du client).</li>
      </ul>
    </div>
  );
}
