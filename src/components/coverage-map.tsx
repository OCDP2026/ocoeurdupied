import { lazy, Suspense } from "react";
import { ClientOnly } from "@tanstack/react-router";
import zones from "@/data/coverage-zones.json";

const MapView = lazy(() => import("./coverage-map-view"));

export function CoverageMap() {
  const brussels = zones.filter((z) => z.code < "1500");
  const brabant = zones.filter((z) => z.code >= "1500").sort((a, b) => a.code.localeCompare(b.code));
  return (
    <section className="site-width section-space coverage">
      <p className="eyebrow">Zones desservies</p>
      <h2>Les communes où vous pouvez réserver en ligne</h2>
      <p className="section-description">
        Passez sur un point pour voir le code postal et la commune. Votre commune n'y figure pas ?
        Appelez le <a href="tel:+32476794309">0476 79 43 09</a>.
      </p>
      <ClientOnly fallback={<div className="coverage-map" />}>
        <Suspense fallback={<div className="coverage-map" />}>
          <MapView />
        </Suspense>
      </ClientOnly>
      <div className="coverage-lists">
        <div>
          <h3>Bruxelles</h3>
          <ul>
            {brussels.map((z) => (
              <li key={z.code}>
                <strong>{z.code}</strong> {z.name}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Brabant flamand</h3>
          <ul>
            {brabant.map((z) => (
              <li key={z.code}>
                <strong>{z.code}</strong> {z.name}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
