import { useEffect, useRef, useState, type Ref } from "react";
import { matchingPresets, parseRegionalSuggestion, retainHouseNumber, type AddressSuggestion } from "@/lib/address-suggestion";
import { Button } from "./ui/button";

export type AddressPick = AddressSuggestion;
type Feature = { properties: { name?: string; street?: string; housenumber?: string; postcode?: string; city?: string; district?: string; countrycode?: string } };

const keyOf = (a: AddressPick) => `${a.street}|${a.postalCode}`.toLowerCase();
function merge(...lists: AddressPick[][]) {
  const seen = new Set<string>();
  return lists.flat().filter((a) => { const k = keyOf(a); if (!a.street || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
}

/**
 * Suggestions d'adresses belges dès les premières lettres : adresses déjà connues du patient,
 * service régional (Flandre et Bruxelles, rapide) et OpenStreetMap (noms français), sans clé.
 */
export function AddressSuggest({ value, onChange, onPick, className, inputRef, ariaLabel, presets = [] }: { value: string; onChange: (v: string) => void; onPick: (a: AddressPick) => void; className?: string; inputRef?: Ref<HTMLInputElement>; ariaLabel?: string; presets?: AddressPick[] }) {
  const [remote, setRemote] = useState<AddressPick[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const userTyped = useRef(false);
  const ctrlRef = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!userTyped.current) return;
    ctrlRef.current?.abort();
    const q = value.trim();
    if (q.length < 3) { setRemote([]); setLoading(false); return; }
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    let regional: AddressPick[] = [];
    let osm: AddressPick[] = [];
    const publish = () => { if (!ctrl.signal.aborted) setRemote(merge(regional, osm)); };
    const t = setTimeout(() => {
      setLoading(true);
      const regionalCall = fetch(`https://geo.api.vlaanderen.be/geolocation/v4/Suggestion?q=${encodeURIComponent(q)}&c=6`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { SuggestionResult: [] }))
        .then((d: { SuggestionResult?: string[] }) => { regional = (d.SuggestionResult ?? []).map(parseRegionalSuggestion).filter((a): a is AddressPick => !!a); publish(); })
        .catch(() => {});
      const osmCall = fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=fr&bbox=2.5,49.5,6.4,51.5&layer=house&layer=street`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { features: [] }))
        .then((d: { features: Feature[] }) => {
          osm = d.features.filter((f) => f.properties.countrycode === "BE" && f.properties.postcode).map((f) => {
            const p = f.properties; const road = p.street ?? p.name ?? "";
            return { street: [road, p.housenumber].filter(Boolean).join(" "), postalCode: p.postcode ?? "", city: p.city ?? p.district ?? "" };
          });
          publish();
        }).catch(() => {});
      void Promise.allSettled([regionalCall, osmCall]).then(() => { if (!ctrl.signal.aborted) setLoading(false); });
    }, 250);
    return () => { clearTimeout(t); };
  }, [value]);
  useEffect(() => () => ctrlRef.current?.abort(), []);
  const known = matchingPresets(presets, userTyped.current ? value : "");
  const items = merge(known, remote);
  const pick = (a: AddressPick) => {
    if (!a.postalCode && !known.some((k) => keyOf(k) === keyOf(a))) {
      // Street-only suggestion: complete the street and let the user type the number.
      const completed = retainHouseNumber(value, a.street);
      userTyped.current = true;
      onChange(completed === a.street ? `${completed} ` : completed);
      return;
    }
    userTyped.current = false;
    ctrlRef.current?.abort();
    setOpen(false);
    setRemote([]);
    onPick({ ...a, street: retainHouseNumber(value, a.street) });
  };
  return (
    <div className="relative">
      <input
        ref={inputRef}
        aria-label={ariaLabel}
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-autocomplete="list"
        className={className}
        value={value}
        autoComplete="off"
        placeholder="Tapez la rue et le numéro…"
        onFocus={() => setOpen(true)}
        onChange={(e) => { userTyped.current = true; setOpen(true); onChange(e.target.value); }}
        onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); } }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && (items.length > 0 || loading) && (
        <ul role="listbox" aria-label="Suggestions d’adresses" className="absolute z-50 mt-1 max-h-72 w-full overflow-auto rounded-md border border-border bg-popover text-popover-foreground shadow-md">
          {items.map((a) => (
            <li key={keyOf(a)}>
              <Button
                variant="ghost"
                type="button"
                role="option"
                className="h-auto w-full justify-start whitespace-normal px-3 py-2 text-left text-sm"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(a)}
              >
                <strong>{a.street}</strong>{a.postalCode || a.city ? ` · ${[a.postalCode, a.city].filter(Boolean).join(" ")}` : ""}
              </Button>
            </li>
          ))}
          {loading && items.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Recherche d’adresses…</li>}
        </ul>
      )}
    </div>
  );
}
