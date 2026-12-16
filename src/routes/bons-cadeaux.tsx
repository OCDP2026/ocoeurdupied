import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Gift, Phone, CalendarDays, MessageCircle } from "lucide-react";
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
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Bons cadeaux</p><h1>Bon cadeau : offrez un soin de pédicure médicale</h1><p className="section-description">Envie de faire plaisir à un proche ? Prenez soin de ceux que vous aimez : offrez-leur un soin de pédicure médicale spécialisée, au cabinet à Meise ou à domicile. Un parent dont les ongles sont devenus difficiles à couper, une personne qui ne peut plus se pencher, un proche diabétique qui a besoin d'un suivi attentif : c'est un cadeau utile, qui se ressent à chaque pas.</p></div></section>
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
        <Button asChild variant="medicalOutline" size="medical"><a href={ready ? `https://wa.me/32476794309?text=${encodeURIComponent(body)}` : "#commander"} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (!ready) { e.preventDefault(); alert("Merci de remplir votre nom, votre téléphone ou e-mail et le nom du bénéficiaire."); } }}><MessageCircle />Envoyer par WhatsApp</a></Button>
        <Button asChild variant="medicalOutline" size="medical"><a href="tel:+32476794309"><Phone />Commander par téléphone</a></Button>
      </div>
      <p className="text-sm opacity-80">« Envoyer ma commande » ouvre votre messagerie avec la commande déjà rédigée : il suffit de cliquer sur Envoyer. Votre messagerie ne s'ouvre pas ? Utilisez WhatsApp, appelez le 0476 79 43 09 ou écrivez à info.ocdp@gmail.com. Nous confirmons chaque commande par téléphone ou par message.</p>

      <h2>Offre réservée aux détenteurs d'un bon : le Baume Daroua</h2>
      <div className="rounded-lg border border-border p-4">
        <p><strong>Le Baume Daroua</strong> est un baume de massage riche, à base de graisse de bosse de dromadaire (la « Daroua »), d'huile d'olive, de cire d'abeille et d'une synergie de six huiles essentielles. Utilisé depuis des siècles par les peuples nomades du Sahara pour protéger la peau des climats extrêmes, il nourrit en profondeur les peaux très sèches et apporte un vrai confort aux zones tendues. Pas seulement pour les pieds : mains gercées, talons crevassés, nuque, dos, genoux…</p>
        <p>Sur présentation du numéro de votre bon ou de votre carte de soins, il est à <strong>40 € au lieu de 50 €</strong>, jusqu'au 31 janvier 2027, dans la limite des stocks. Il n'est pas vendu en ligne : demandez-le à votre praticienne pendant le soin. <strong>Soin à domicile ?</strong> Signalez-le en prenant rendez-vous, avec la quantité souhaitée, pour qu'elle puisse vous l'apporter.</p>
        <details className="mt-3">
          <summary className="cursor-pointer font-semibold underline">Lire tous ses bienfaits, sa composition et les précautions</summary>
          <div className="mt-3 grid gap-3">
            <h3>D'où vient la Daroua ?</h3>
            <p>Dans la tradition nomade du Sahara, notamment dans le sud du Maroc, « Daroua » signifie « sommet » en arabe. Le mot désigne la graisse noble extraite uniquement de la bosse du dromadaire : la réserve qui permet à l'animal de survivre dans le désert. Les populations sahraouies l'utilisent depuis des siècles pour nourrir et protéger la peau.</p>
            <h3>Pour la peau</h3>
            <p>La Daroua est naturellement riche en acides gras (oméga 9) et en vitamines A, E, K et B12. Elle nourrit intensément les peaux très sèches, les talons crevassés, les mains gercées et les peaux qui tiraillent. Elle est considérée comme non comédogène. L'huile d'olive apporte souplesse et antioxydants ; la cire d'abeille forme un film protecteur qui limite le dessèchement.</p>
            <h3>Pour le confort des muscles et des articulations</h3>
            <p>En massage, la synergie d'huiles essentielles procure une sensation de fraîcheur (menthe poivrée) puis de chaleur (cannelle, gingembre) qui aide à détendre les zones tendues : nuque, dos, genoux, mollets après l'effort. Le romarin et la lavande complètent la formule.</p>
            <h3>Pour respirer plus librement</h3>
            <p>Massé sur le thorax, l'eucalyptus et la menthe poivrée apportent une agréable sensation de dégagement pendant les rhumes de l'hiver.</p>
            <h3>Comment l'utiliser ?</h3>
            <p>Chauffez une noisette de baume entre vos mains, puis massez la zone concernée une à trois fois par jour. Lavez-vous les mains après usage.</p>
            <h3>Composition (INCI)</h3>
            <p>Camelus Dromedarius Fat, Olea Europaea Fruit Oil, Cera Alba, Eucalyptus Globulus Leaf Oil, Rosmarinus Officinalis Leaf Oil, Lavandula Angustifolia Oil, Cinnamomum Zeylanicum Bark Oil, Mentha Piperita Oil, Zingiber Officinale Root Oil.</p>
            <h3>Précautions importantes</h3>
            <p>Usage externe uniquement. Ne pas utiliser chez la femme enceinte ou allaitante, chez l'enfant de moins de 6 ans, ni chez les personnes épileptiques ou asthmatiques. Ne pas appliquer sur une plaie, une peau irritée ou les muqueuses ; éviter le contour des yeux. Contient des allergènes naturels des huiles essentielles (limonène, linalol, cinnamal…) : en cas de peau sensible, faites un test dans le pli du coude 24 heures avant. En cas de contact avec les yeux, rincez avec une huile végétale. À éviter en cas d'allergie aux produits de la ruche. Une sensation de chaleur est normale ; en cas de rougeur ou d'irritation, arrêtez l'utilisation.</p>
            <p className="text-sm opacity-80">Le Baume Daroua est un produit de soin et de confort. Il ne remplace pas un traitement médical : en cas de douleur persistante ou de maladie de peau, demandez l'avis de votre médecin.</p>
          </div>
        </details>
      </div>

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
