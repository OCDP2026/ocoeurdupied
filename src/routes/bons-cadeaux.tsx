import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Gift, Phone, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageMeta, SHARE_IMAGE } from "@/lib/site-content";

export const Route = createFileRoute("/bons-cadeaux")({
  staticData: { sitemap: true },
  head: () => pageMeta(
    "Bon cadeau pédicure médicale spécialisée à Meise et à domicile | Ô Cœur du Pied",
    "Bon ou carte de soins de pédicure médicale spécialisée, à offrir ou à s'offrir, pour un suivi dans la durée : bon 50 € (cabinet de Meise) ou 60 € (à domicile), valable 2 ans. Packs de 3 ou 5 soins à prix réduit.",
    SHARE_IMAGE,
    "/bons-cadeaux",
  ),
  component: BonsCadeaux,
});

const offers = [
  { id: "cab-1", label: "Bon cadeau – 1 soin au cabinet (Meise)", price: 50, advantage: "Idéal pour découvrir ou offrir", validity: "2 ans" },
  { id: "dom-1", label: "Bon cadeau – 1 soin à domicile", price: 60, advantage: "Aucun déplacement pour le bénéficiaire", validity: "2 ans" },
  { id: "cab-3", label: "Carte de 3 soins au cabinet", price: 140, was: 150, advantage: "10 € offerts + séances planifiées", validity: "1 an" },
  { id: "dom-3", label: "Carte de 3 soins à domicile", price: 170, was: 180, advantage: "10 € offerts + séances planifiées", validity: "1 an" },
  { id: "cab-5", label: "Carte de 5 soins au cabinet", price: 225, was: 250, advantage: "25 € offerts + séances planifiées", validity: "1 an" },
  { id: "dom-5", label: "Carte de 5 soins à domicile", price: 270, was: 300, advantage: "30 € offerts + séances planifiées", validity: "1 an" },
];

const EMAIL = "info.ocdp@gmail.com";

function BonsCadeaux() {
  const [offer, setOffer] = useState("cab-1");
  const [buyer, setBuyer] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [beneficiary, setBeneficiary] = useState("");
  const [sent, setSent] = useState(false);
  const chosen = offers.find((o) => o.id === offer) ?? offers[0]!;
  const body = [
    "Bonjour,",
    "",
    "Je souhaite commander :",
    `- ${chosen.label} : ${chosen.price} €`,
    "",
    `Nom et prénom : ${buyer}`,
    `E-mail : ${email}`,
    `Téléphone : ${phone}`,
    `Bénéficiaire : ${beneficiary.trim() || "moi-même"}`,
    "",
    "Merci de m'envoyer les informations de paiement.",
  ].join("\n");
  const mailto = `mailto:${EMAIL}?subject=${encodeURIComponent(`Commande – ${chosen.label}`)}&body=${encodeURIComponent(body)}`;
  const ready = buyer.trim() && /.+@.+\..+/.test(email.trim()) && phone.replace(/\D/g, "").length >= 9;

  return <main>
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Bons cadeaux et cartes de soins</p><h1>Offrez (ou offrez-vous) le confort à chaque pas</h1><p className="section-description">Prendre soin de ses pieds, c'est prendre soin de son équilibre, de son autonomie et de son bien-être au quotidien. Pour vous-même ou pour un proche, nos bons et cartes de soins donnent accès à une pédicure médicale spécialisée, au cabinet à Meise ou à domicile, et à un suivi régulier dans la durée.</p><div className="help-actions"><Button asChild variant="medical" size="medical"><a href="#commander"><Gift />Commander mon bon / ma carte</a></Button><Button asChild variant="medicalOutline" size="medical"><a href="tel:+32476794309"><Phone />0476 79 43 09</a></Button></div></div></section>
    <section className="site-width section-space help-width care-article">
      <h2>Un cadeau vraiment utile</h2>
      <ul>
        <li><strong>Pour un parent âgé, un proche diabétique ou toute personne qui a des difficultés à se déplacer</strong> et qui ne parvient plus à soigner ses pieds en toute sécurité.</li>
        <li><strong>Pour vous-même</strong>, pour prévenir les douleurs et garder des pieds sains toute l'année, avec un suivi par la même équipe.</li>
        <li><strong>Hygiène et douceur :</strong> instruments stérilisés, prise en charge attentive et adaptée à chaque personne.</li>
      </ul>

      <h2>Nos bons cadeaux et cartes de soins</h2>
      <div className="overflow-x-auto"><table className="w-full text-left"><tbody>
        <tr className="border-b border-border"><th className="py-3 pr-4">Formule</th><th className="py-3 pr-4">Tarif</th><th className="py-3 pr-4">Votre avantage</th><th className="py-3">Validité</th></tr>
        {offers.map((o) => <tr key={o.id} className="border-b border-border"><td className="py-3 pr-4">{o.label}</td><td className="py-3 pr-4 font-semibold whitespace-nowrap">{o.price} €{o.was ? <span className="ml-2 font-normal line-through opacity-60">{o.was} €</span> : null}</td><td className="py-3 pr-4">{o.advantage}</td><td className="py-3">{o.validity}</td></tr>)}
      </tbody></table></div>
      <p className="rounded-lg border border-border p-4"><strong>Bon à savoir :</strong> un bon ou une carte peut être partagé (en couple ou en famille). Chaque séance est pour une personne : il suffit de donner son nom à la prise de rendez-vous.</p>

      <h2>Comment commander ?</h2>
      <p>1. <strong>Choisissez votre formule</strong> dans le formulaire ci-dessous.</p>
      <p>2. <strong>Réglez par virement :</strong> vous recevez nos coordonnées de paiement par e-mail.</p>
      <p>3. <strong>Recevez votre bon :</strong></p>
      <ul>
        <li><strong>Bon cadeau (1 soin) :</strong> envoyé en PDF dès réception du paiement, prêt à imprimer ou à offrir par e-mail.</li>
        <li><strong>Carte de 3 ou 5 soins :</strong> nous vous appelons dans les 24 heures (jours ouvrables) après le paiement pour planifier ensemble vos séances : la première dans les 30 jours, les suivantes toutes les 4 à 8 semaines.</li>
      </ul>
      <p>4. <strong>Profitez du soin :</strong> le bénéficiaire réserve <Link to="/rendez-vous">en ligne</Link> ou au <a href="tel:+32476794309">0476 79 43 09</a> (du lundi au samedi de 9 h à 18 h) en citant le numéro du bon.</p>

      <h2 id="commander">Commander mon bon ou ma carte</h2>
      <div className="grid gap-4 rounded-lg border border-border p-4">
        <label className="grid gap-1"><span>Votre choix *</span><select className="border border-border rounded-md p-3 bg-background" value={offer} onChange={(e) => setOffer(e.target.value)}>{offers.map((o) => <option key={o.id} value={o.id}>{o.label} ({o.price} €)</option>)}</select></label>
        <label className="grid gap-1"><span>Votre nom et prénom *</span><input className="border border-border rounded-md p-3 bg-background" autoComplete="name" value={buyer} onChange={(e) => setBuyer(e.target.value)} /></label>
        <label className="grid gap-1"><span>Votre e-mail *</span><input type="email" className="border border-border rounded-md p-3 bg-background" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="grid gap-1"><span>Votre téléphone *</span><input type="tel" className="border border-border rounded-md p-3 bg-background" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label className="grid gap-1"><span>Nom du bénéficiaire</span><input className="border border-border rounded-md p-3 bg-background" placeholder="Laissez vide si c'est pour vous" value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} /></label>
        <div className="help-actions">
          <Button asChild variant="medical" size="medical"><a href={ready ? mailto : "#commander"} onClick={(e) => { if (!ready) { e.preventDefault(); alert("Merci d'indiquer votre nom et prénom, une adresse e-mail valide et votre numéro de téléphone."); return; } setSent(true); }}><Gift />Commander mon bon / ma carte</a></Button>
        </div>
        {sent ? <p role="status" className="rounded-md bg-muted p-3"><strong>Merci pour votre commande !</strong> Votre messagerie s'est ouverte avec la commande déjà rédigée : cliquez sur « Envoyer ». Vous recevrez rapidement les informations de paiement par e-mail. Rien ne s'est ouvert ? Appelez le 0476 79 43 09 (du lundi au samedi de 9 h à 18 h) ou écrivez à {EMAIL}.</p> : <p className="text-sm opacity-80">Le bouton ouvre votre messagerie avec la commande déjà rédigée. Nous confirmons chaque commande par e-mail ou par téléphone.</p>}
      </div>
      <p className="text-sm opacity-80">En cas d'imprévu, un report de rendez-vous est possible par bon ou par carte : voir les règles ci-dessous.</p>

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
