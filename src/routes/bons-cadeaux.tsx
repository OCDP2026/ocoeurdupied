import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Gift, Phone, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageMeta, SHARE_IMAGE } from "@/lib/site-content";

export const Route = createFileRoute("/bons-cadeaux")({
  staticData: { sitemap: true },
  head: () => pageMeta(
    "Bon cadeau pédicure médicale à Meise et à domicile | Ô Cœur du Pied",
    "Offrez un soin de pédicure médicale spécialisée : bon cadeau 50 € (cabinet de Meise) ou 60 € (à domicile), valable 2 ans. Packs de 3 ou 5 soins à prix réduit.",
    SHARE_IMAGE,
    "/bons-cadeaux",
  ),
  component: BonsCadeaux,
});

const offers = [
  { id: "cab-1", label: "Bon cadeau – 1 soin au cabinet (Meise)", price: 50, validity: "2 ans" },
  { id: "dom-1", label: "Bon cadeau – 1 soin à domicile", price: 60, validity: "2 ans" },
  { id: "cab-3", label: "Carte de 3 soins au cabinet", price: 140, was: 150, validity: "1 an" },
  { id: "dom-3", label: "Carte de 3 soins à domicile", price: 170, was: 180, validity: "1 an" },
  { id: "cab-5", label: "Carte de 5 soins au cabinet", price: 225, was: 250, validity: "1 an" },
  { id: "dom-5", label: "Carte de 5 soins à domicile", price: 270, was: 300, validity: "1 an" },
];

const EMAIL = "info.ocdp@gmail.com";

function BonsCadeaux() {
  const [offer, setOffer] = useState(offers[0].id);
  const [buyer, setBuyer] = useState("");
  const [contact, setContact] = useState("");
  const [beneficiary, setBeneficiary] = useState("");
  const [commune, setCommune] = useState("");
  const [message, setMessage] = useState("");
  const chosen = offers.find((o) => o.id === offer) ?? offers[0];
  const body = [
    "Bonjour,",
    "",
    "Je souhaite commander :",
    `- ${chosen.label} : ${chosen.price} €`,
    "",
    `Mon nom : ${buyer}`,
    `Mon téléphone / e-mail : ${contact}`,
    `Bénéficiaire : ${beneficiary}`,
    `Commune du bénéficiaire : ${commune}`,
    `Message à imprimer sur le bon : ${message}`,
    "",
    "Merci de m'envoyer les informations de paiement.",
  ].join("\n");
  const mailto = `mailto:${EMAIL}?subject=${encodeURIComponent(`Commande bon cadeau – ${chosen.label}`)}&body=${encodeURIComponent(body)}`;
  const ready = buyer.trim() && contact.trim() && beneficiary.trim();

  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Bons cadeaux</p><h1>Offrez un soin des pieds</h1><p className="section-description">Un proche a les pieds douloureux, des ongles difficiles à couper ou ne peut plus se pencher ? Offrez-lui un soin de pédicure médicale spécialisée, au cabinet à Meise ou chez lui. Il prend rendez-vous quand il le souhaite.</p></div></section>
    <section className="site-width section-space help-width care-article">
      <h2>Nos bons et cartes de soins</h2>
      <table className="w-full text-left"><tbody>
        <tr className="border-b border-border"><th className="py-3 pr-4">Formule</th><th className="py-3 pr-4">Prix</th><th className="py-3">Validité</th></tr>
        {offers.map((o) => <tr key={o.id} className="border-b border-border"><td className="py-3 pr-4">{o.label}</td><td className="py-3 pr-4 font-semibold">{o.price} €{o.was ? <span className="ml-2 font-normal line-through opacity-60">{o.was} €</span> : null}</td><td className="py-3">{o.validity}</td></tr>)}
      </tbody></table>
      <p><strong>Un bon ou une carte peut servir à plusieurs personnes</strong> (un couple, une famille) : chaque séance est pour une personne, qui donne son nom à la prise de rendez-vous. Le report unique et le décompte des séances s'appliquent au bon ou à la carte, pas à chaque personne.</p>
      <p>Les cartes de 3 ou 5 soins sont idéales pour un suivi régulier : vous payez en une fois, à prix réduit, et <strong>nous planifions vos séances avec vous dès l'achat</strong>, pour vous garantir vos créneaux.</p>

      <h2>Comment ça marche ?</h2>
      <p>1. Vous choisissez votre bon et remplissez le formulaire ci-dessous.</p>
      <p>2. Nous vous envoyons les informations de paiement par virement, par SMS ou par e-mail.</p>
      <p>3. Dès réception du paiement, vous recevez le bon en PDF, prêt à imprimer ou à transférer.</p>
      <p>Carte de 3 ou 5 soins : dès le paiement reçu, nous vous appelons pour fixer ensemble toutes vos séances.</p>
      <p>4. Le bénéficiaire prend rendez-vous <Link to="/rendez-vous">en ligne</Link> ou au <a href="tel:+32476794309">0476 79 43 09</a>, en citant le numéro du bon.</p>

      <h2 id="commander">Commander un bon</h2>
      <div className="grid gap-4">
        <label className="grid gap-1"><span>Bon ou carte de soins</span><select className="border border-border rounded-md p-3 bg-background" value={offer} onChange={(e) => setOffer(e.target.value)}>{offers.map((o) => <option key={o.id} value={o.id}>{o.label} – {o.price} €</option>)}</select></label>
        <label className="grid gap-1"><span>Votre nom *</span><input className="border border-border rounded-md p-3 bg-background" value={buyer} onChange={(e) => setBuyer(e.target.value)} /></label>
        <label className="grid gap-1"><span>Votre téléphone ou e-mail *</span><input className="border border-border rounded-md p-3 bg-background" value={contact} onChange={(e) => setContact(e.target.value)} /></label>
        <label className="grid gap-1"><span>Nom du bénéficiaire *</span><input className="border border-border rounded-md p-3 bg-background" value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} /></label>
        <label className="grid gap-1"><span>Commune du bénéficiaire</span><input className="border border-border rounded-md p-3 bg-background" value={commune} onChange={(e) => setCommune(e.target.value)} /></label>
        <label className="grid gap-1"><span>Petit message à imprimer sur le bon (facultatif)</span><input className="border border-border rounded-md p-3 bg-background" value={message} onChange={(e) => setMessage(e.target.value)} /></label>
      </div>
      <div className="help-actions">
        <Button asChild variant="medical" size="medical"><a href={ready ? mailto : "#commander"} aria-disabled={!ready} onClick={(e) => { if (!ready) { e.preventDefault(); alert("Merci de remplir votre nom, votre téléphone ou e-mail et le nom du bénéficiaire."); } }}><Gift />Envoyer ma commande</a></Button>
        <Button asChild variant="medicalOutline" size="medical"><a href="tel:+32476794309"><Phone />Commander par téléphone</a></Button>
      </div>
      <p className="text-sm opacity-80">Le bouton ouvre votre messagerie avec la commande déjà rédigée : il suffit de l'envoyer. Vous préférez ? Appelez ou envoyez un SMS au 0476 79 43 09.</p>

      <h2>Offre exceptionnelle : le Baume Daroua</h2>
      <p>Lors du soin, sur présentation du numéro de votre bon ou de votre carte de soins, le Baume Daroua est à <strong>40 € au lieu de 50 €</strong>. Offre valable jusqu'au 31 janvier 2027, dans la limite des stocks. Le baume n'est pas vendu en ligne : demandez-le à votre praticienne pendant le soin. <strong>Soin à domicile ?</strong> Signalez-le en prenant rendez-vous, avec la quantité souhaitée, pour que la praticienne puisse vous l'apporter.</p>

      <h2>Ce que comprend un bon</h2>
      <p>Un bon correspond à <strong>une séance de soin de 45 minutes maximum</strong>, au cabinet comme à domicile. Si des pieds n'ont pas été soignés depuis longtemps, tout ne peut pas être réglé en une seule séance : c'est la praticienne qui évalue l'état des pieds et qui juge si un ou plusieurs autres rendez-vous sont nécessaires. Ces séances supplémentaires sont payées au tarif habituel (ou avec un autre bon).</p>
      <p>Nos praticiennes sont des pédicures médicales spécialisées, pas des médecins. Elles ne posent pas de diagnostic et ne prescrivent pas de traitement : si votre situation le demande, elles vous orientent vers votre médecin.</p>

      <h2>Reports et annulations : la règle est simple</h2>
      <div className="rounded-lg border border-border p-4">
        <p><strong>1. Un seul report ou une seule annulation par bon ou par carte de soins</strong>, à condition de prévenir au moins 24 heures avant le rendez-vous (au 0476 79 43 09 ou en ligne).</p>
        <p><strong>2. Au-delà de ce report unique, la séance est considérée comme effectuée</strong> et elle est décomptée du bon ou de la carte.</p>
        <p><strong>3. Une séance annulée moins de 24 heures avant, ou un rendez-vous manqué, est considéré comme effectué</strong> et décompté.</p>
        <p><strong>Exception médicale :</strong> en cas d'hospitalisation ou de problème médical justifié par un certificat, la séance est reportée sans être décomptée, à chaque fois. Si la maladie empêche d'utiliser le bon ou la carte avant sa date de fin, la validité est prolongée une fois de 6 mois, sur présentation du certificat. Si c'est la praticienne qui doit déplacer le rendez-vous, cela ne compte évidemment pas comme votre report.</p>
        <p><strong>En cas de décès :</strong> les séances restantes peuvent être utilisées par un proche désigné par la famille, jusqu'à la date de fin du bon ou de la carte.</p>
        <p>Pourquoi cette règle ? Chaque rendez-vous bloque une praticienne, souvent avec un déplacement prévu. Cette règle nous permet de garder des créneaux disponibles pour tous nos patients.</p>
      </div>

      <h2>Conditions</h2>
      <p>Bon cadeau : valable 2 ans à partir de la date d'achat, pour 1 séance de soin de 45 minutes maximum. Carte de 3 ou 5 soins : valable 1 an à partir de la date d'achat ; le premier rendez-vous est fixé dans les 30 jours qui suivent l'achat et les séances suivantes sont planifiées à l'avance, en principe toutes les 4 à 8 semaines, selon l'avis de la praticienne. Reports et annulations : voir la règle ci-dessus (un seul report par bon ou par carte ; au-delà, ou à moins de 24 h, la séance est décomptée). Bons émis par Ô Cœur du Pied. Un bon de 1 soin suit la même règle de report. Frais de stationnement éventuels en plus pour les soins à domicile. Non échangeable contre de l'argent. Non remboursable, sauf droit de rétractation légal de 14 jours après un achat en ligne si le bon n'a pas été utilisé.</p>
      <div className="help-actions"><Button asChild variant="medicalOutline" size="medical"><Link to="/rendez-vous"><CalendarDays />Vous avez un bon ? Prendre rendez-vous</Link></Button></div>
    </section>
  </main>;
}
