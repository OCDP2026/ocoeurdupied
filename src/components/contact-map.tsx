import { useState } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CABINET } from "@/lib/site-content";

/** La carte Google ne se charge qu’après un clic : aucun cookie Google sans accord du visiteur. */
export function ContactMap() {
  const [show, setShow] = useState(false);
  const q = encodeURIComponent(`${CABINET.street}, ${CABINET.postalCode} ${CABINET.city}, Belgique`);
  return <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-card">
    {show ? <iframe title="Carte Google du cabinet Ô Cœur du Pied à Meise" src={`https://maps.google.com/maps?q=${q}&z=15&output=embed`} className="block h-[380px] w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
      : <div className="flex h-[380px] flex-col items-center justify-center gap-4 p-6 text-center"><MapPin size={32} /><p>{CABINET.street}, {CABINET.postalCode} {CABINET.city}</p><p className="text-sm text-muted-foreground">En affichant la carte, vous acceptez que Google puisse déposer des cookies.</p><Button variant="medical" size="medical" type="button" onClick={() => setShow(true)}>Afficher la carte Google</Button><a className="underline" href={`https://www.google.com/maps/search/?api=1&query=${q}`} target="_blank" rel="noopener noreferrer">Ouvrir dans Google Maps</a></div>}
  </div>;
}
