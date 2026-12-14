import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { CalendarDays, Phone, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSlots } from "@/lib/booking.functions";
import { formatTime, practitioners, upcomingDates, type PractitionerId } from "@/lib/booking-rules";
import { homeZones } from "@/lib/seo-local";
import { homeSectors, publicSectorLabel } from "@/lib/home-sectors";
import { citiesForPostalCode, localitiesForSearch } from "@/lib/postal-codes";
import { isPhoneOnlyPostalCode } from "@/lib/postal-zones";
import { pageMeta, SHARE_IMAGE } from "@/lib/site-content";

export const Route = createFileRoute("/pedicure-a-domicile")({
  staticData: { sitemap: true },
  head: () => pageMeta("Pédicure médicale spécialisée à domicile à Bruxelles et Brabant flamand | Ô Cœur du Pied", "Soins de pédicure médicale spécialisée à domicile dans 8 secteurs de Bruxelles et du Brabant flamand autour de Meise. Soin à domicile : 60 €.", SHARE_IMAGE, "/pedicure-a-domicile"),
  component: Page,
});

function Page() {
  const groups = ["Bruxelles", "Brabant flamand"] as const;
  const navigate = useNavigate();
  const fetchSlots = useServerFn(getSlots);
  const [query, setQuery] = useState("");
  const [locality, setLocality] = useState<{ code: string; city: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [days, setDays] = useState<{ date: string; choices: { start: number; practitioner: PractitionerId }[] }[]>([]);
  const code = locality?.code ?? (/^[1-9]\d{3}$/.test(query.trim()) ? query.trim() : "");


  async function searchLocality(chosen: { code: string; city: string } | null) {
    const effective = chosen ?? (/^[1-9]\d{3}$/.test(query.trim()) ? { code: query.trim(), city: citiesForPostalCode(query.trim())[0] ?? "" } : null);
    if (!effective) return;
    if (isPhoneOnlyPostalCode(effective.code)) {
      setError("La réservation en ligne n’est pas possible pour ce code postal. Appelez le 0476 79 43 09.");
      setDays([]);
      return;
    }
    if (!chosen) setLocality(effective);
    setBusy(true);
    setError("");
    setDays([]);
    try {
      const candidates = upcomingDates(Date.now(), 21).filter((d) => d.weekday !== 0).slice(0, 6);
      const results = await Promise.all(
        candidates.map(async (d) => {
          const r = await fetchSlots({ data: { date: d.date, practitioner: null, location: "domicile", postalCode: effective.code } });
          if (r.error) throw new Error(r.error);
          return { date: d.date, choices: r.choices };
        }),
      );
      setDays(results);
      if (results.every((r) => r.choices.length === 0)) {
        setError("Aucun créneau disponible en ligne dans les prochains jours pour cette commune. Appelez le 0476 79 43 09.");
      }
    } catch {
      setError("Les disponibilités ne peuvent pas être vérifiées pour le moment.");
    } finally {
      setBusy(false);
    }
  }

  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Soins à domicile</p><h1>Pédicure médicale spécialisée à domicile</h1><p className="section-description">Quand se déplacer est difficile, la praticienne vient chez vous, à Bruxelles et dans le Brabant flamand.</p></div></section>
    <section className="site-width section-space help-width care-article">
      <h2>Comment ça se passe ?</h2>
      <p>Le soin de base dure 45 minutes. Nous réservons 1 h 15 pour l’intervention et l’organisation du déplacement. Nous apportons le matériel et appliquons les mêmes règles d’hygiène qu’au cabinet. Tarif : 60 €. Frais de parking éventuels à la charge du patient. Paiement à la fin du soin, en espèces ou par application mobile (Bancontact, Payconiq ou QR code).</p>
      <div className="help-actions"><Button asChild variant="medical" size="medical"><Link to="/rendez-vous"><CalendarDays />Prendre rendez-vous</Link></Button><Button asChild variant="medicalOutline" size="medical"><a href="tel:+32476794309"><Phone />0476 79 43 09</a></Button></div>
      <section className="grid gap-3 rounded-lg border border-border bg-secondary/20 p-4" aria-label="Disponibilités par commune">
        <h2 className="m-0">Disponibilités par commune</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="min-w-[180px] flex-1"
            aria-label="Code postal ou commune"
            placeholder="Ex. 1070, 1860 ou Anderlecht"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setLocality(null); setDays([]); setError(""); }}
          />

        </div>
        {!locality && query.trim().length >= 2 && (
          <div className="flex flex-wrap gap-2">
            {localitiesForSearch(query).slice(0, 8).map((l) => (
              <Button key={`${l.code}-${l.city}`} type="button" variant="medicalOutline" size="sm" onClick={() => { setLocality(l); setQuery(`${l.code} ${l.city}`); void searchLocality(l); }}>
                {l.code} · {l.city}
              </Button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="button" variant="medical" disabled={busy || (!locality && !/^[1-9]\d{3}$/.test(query.trim()))} onClick={() => void searchLocality(locality)}>
            <Search />{busy ? "Recherche…" : "Voir les disponibilités"}
          </Button>
          <div className="tt-legend" aria-label="Couleurs des praticiennes">
            <span className="tt-legend-item" data-tone="lucie">Lucie</span>
            <span className="tt-legend-item" data-tone="peggy">Peggy</span>
            <span className="tt-legend-item" data-tone="sophie">Sophie</span>
          </div>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
        {days.length > 0 && (
          <div className="locality-days-grid">
            {days.map((d) => (
              <article key={d.date} className="locality-day-card">
                <h3 className="locality-day-heading">
                  {new Date(`${d.date}T12:00:00Z`).toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long" })}
                </h3>
                {d.choices.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Aucun créneau libre.</p>
                ) : (
                  <div className="locality-slots-wrap">
                    {d.choices.map((slot) => (
                      <button
                        key={`${slot.start}-${slot.practitioner}`}
                        type="button"
                        className="slot-practitioner"
                        data-tone={slot.practitioner}
                        onClick={() => {
                          const q = new URLSearchParams({
                            location: "domicile",
                            postalCode: locality?.code ?? code,
                            city: locality?.city ?? "",
                            date: d.date,
                            start: String(slot.start),
                            practitioner: slot.practitioner,
                          });
                          void navigate({ to: "/rendez-vous", search: Object.fromEntries(q.entries()) as never });
                        }}
                      >
                        <span>{formatTime(slot.start)}</span>
                        <small>{practitioners.find((p) => p.id === slot.practitioner)?.name}</small>
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <h2>Nos secteurs</h2>
      <p>Page dédiée : <Link to="/pedicure-a-domicile/wemmel">pédicure médicale spécialisée à domicile à Wemmel</Link> · <a href="/nl/pedicure-aan-huis/wemmel" hrefLang="nl" lang="nl">Medische pedicure aan huis in Wemmel (Nederlands)</a></p>
      <ul>{homeSectors.map((s) => <li key={s.slug}><Link to="/pedicure-a-domicile/$commune" params={{ commune: s.slug }}>{publicSectorLabel(s)}</Link> — {s.codes.join(", ")}</li>)}</ul>
      {groups.map((g) => <div key={g}><h2 className="communes-list-heading">Liste complète des communes — {g}</h2><ul className="grid gap-2 sm:grid-cols-2">{homeZones.filter((z) => z.region === g).map((z) => <li key={z.code}>{z.name} ({z.code})</li>)}</ul></div>)}
      <p>Votre code postal n’est pas dans la liste (par exemple 1000 ou 1210) ? Appelez-nous au <a href="tel:+32476794309">0476 79 43 09</a>.</p>
    </section>
  </main>;
}
