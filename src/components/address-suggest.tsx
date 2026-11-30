import { useEffect, useRef, useState, type Ref } from "react";
import { retainHouseNumber } from "@/lib/address-suggestion";
import { Button } from "./ui/button";

export type AddressPick = { street: string; postalCode: string; city: string };
type Feature = { properties: { name?: string; street?: string; housenumber?: string; postcode?: string; city?: string; district?: string; countrycode?: string } };

/** Suggestions d'adresses belges (service public OpenStreetMap, sans clé). */
export function AddressSuggest({ value, onChange, onPick, className, inputRef, ariaLabel }: { value: string; onChange: (v: string) => void; onPick: (a: AddressPick) => void; className?: string; inputRef?: Ref<HTMLInputElement>; ariaLabel?: string }) {
  const [items, setItems] = useState<AddressPick[]>([]);
  const [open, setOpen] = useState(false);
  const userTyped = useRef(false);
  const ctrlRef = useRef<AbortController | null>(null);
  useEffect(() => {
    ctrlRef.current?.abort();
    if (!userTyped.current) { setItems([]); setOpen(false); return; }
    const q = value.trim();
    if (q.length < 3) { setItems([]); setOpen(false); return; }
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    const t = setTimeout(() => {
      fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=fr&bbox=2.5,49.5,6.4,51.5&layer=house&layer=street`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { features: [] }))
        .then((d: { features: Feature[] }) => {
          if (!userTyped.current || ctrl.signal.aborted) return;
          const seen = new Set<string>();
          const list = d.features.filter((f) => f.properties.countrycode === "BE" && f.properties.postcode).map((f) => {
            const p = f.properties; const road = p.street ?? p.name ?? "";
            return { street: [road, p.housenumber].filter(Boolean).join(" "), postalCode: p.postcode ?? "", city: p.city ?? p.district ?? "" };
          }).filter((a) => { const k = `${a.street}|${a.postalCode}`; if (!a.street || seen.has(k)) return false; seen.add(k); return true; });
          setItems(list);
          setOpen(list.length > 0);
        }).catch(() => {});
    }, 300);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [value]);
  return (
    <div className="relative">
      <input
        ref={inputRef}
        aria-label={ariaLabel}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        className={className}
        value={value}
        autoComplete="off"
        placeholder="Tapez la rue et le numéro…"
        onChange={(e) => { userTyped.current = true; onChange(e.target.value); }}
        onKeyDown={(e) => { if (e.key === "Escape") { userTyped.current = false; setOpen(false); setItems([]); } }}
        onBlur={() => setTimeout(() => { userTyped.current = false; setOpen(false); }, 150)}
      />
      {open && items.length > 0 && (
        <ul role="listbox" className="absolute z-50 mt-1 w-full overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md">
          {items.map((a) => (
            <li key={`${a.street}-${a.postalCode}`}>
              <Button
                variant="ghost"
                type="button"
                className="h-auto w-full justify-start whitespace-normal px-3 py-2 text-left text-sm"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  userTyped.current = false;
                  ctrlRef.current?.abort();
                  setOpen(false);
                  setItems([]);
                  onPick({ ...a, street: retainHouseNumber(value, a.street) });
                }}
              >
                <strong>{a.street}</strong> · {a.postalCode} {a.city}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
