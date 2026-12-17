import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { GIFT_OFFERS, GIFT_ORDER_EMAIL } from "@/lib/gift-offers";
import { sendGiftOrder } from "@/lib/gift-order.functions";
import { CareBooklets } from "@/components/care-booklets";
import { Gift, Phone, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageMeta, SHARE_IMAGE } from "@/lib/site-content";

export const Route = createFileRoute("/bons-cadeaux")({
  staticData: { sitemap: true },
  head: () => pageMeta(
    "Bon cadeau pédicure médicale spécialisée à Meise et à domicile | Ô Cœur du Pied",
    "Bon ou carnet de soins de pédicure médicale spécialisée, à offrir ou à s'offrir, pour un suivi dans la durée : bon 50 € (cabinet de Meise) ou 60 € (à domicile), valables 2 ans. Carnets de 3 ou 5 soins à prix réduit.",
    SHARE_IMAGE,
    "/bons-cadeaux",
  ),
  component: BonsCadeaux,
});

const offers = GIFT_OFFERS;

const EMAIL = GIFT_ORDER_EMAIL;

function BonsCadeaux() {
  const [offer, setOffer] = useState("cab-1");
  useEffect(() => {
    try { const o = new URLSearchParams(window.location.search).get("offre"); if (o && offers.some((x) => x.id === o)) setOffer(o); } catch { /* ignore */ }
  }, []);
  const [buyer, setBuyer] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [beneficiary, setBeneficiary] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [reference, setReference] = useState("");
  const submitOrder = useServerFn(sendGiftOrder);
  const submit = async () => {
    if (!ready) { alert("Merci d'indiquer votre nom et prénom, une adresse e-mail valide et votre numéro de téléphone."); return; }
    setStatus("sending");
    try {
      const r = await submitOrder({ data: { offer, buyer, email, phone, beneficiary, website } });
      setReference(r.reference); setStatus("sent");
    } catch { setStatus("error"); }
  };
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
    <section className="page-intro"><div className="site-width"><p className="eyebrow">Bons cadeaux et carnets de soins</p><h1>Offrez (ou offrez-vous) le confort à chaque pas</h1><p className="section-description">Prendre soin de ses pieds, c'est prendre soin de son équilibre, de son autonomie et de son bien-être au quotidien. Pour vous-même ou pour un proche, nos bons et carnets de soins donnent accès à une pédicure médicale spécialisée, au cabinet à Meise ou à domicile, et à un suivi régulier dans la durée.</p><div className="help-actions"><Button asChild variant="medical" size="medical"><a href="#commander"><Gift />Commander mon bon / mon carnet</a></Button><Button asChild variant="medicalOutline" size="medical"><a href="tel:+32476794309"><Phone />0476 79 43 09</a></Button></div></div></section>
    <section className="site-width section-space help-width care-article">
      <h2>Un cadeau vraiment utile</h2>
      <ul>
        <li><strong>Pour un parent âgé, un proche diabétique ou toute personne qui a des difficultés à se déplacer</strong> et qui ne parvient plus à soigner ses pieds en toute sécurité.</li>
        <li><strong>Pour vous-même</strong>, pour prévenir les douleurs et garder des pieds sains toute l'année, avec un suivi par la même équipe.</li>
        <li><strong>Hygiène et douceur :</strong> instruments stérilisés, prise en charge attentive et adaptée à chaque personne.</li>
      </ul>

      <h2>Nos bons cadeaux et carnets de soins</h2>
      <div className="overflow-x-auto"><table className="w-full text-left"><tbody>
        <tr className="border-b border-border"><th className="py-3 pr-4">Formule</th><th className="py-3 pr-4">Tarif</th><th className="py-3 pr-4">Votre avantage</th><th className="py-3">Validité</th></tr>
        {offers.map((o) => <tr key={o.id} className="border-b border-border"><td className="py-3 pr-4">{o.label}</td><td className="py-3 pr-4 font-semibold whitespace-nowrap">{o.price} €{o.was ? <span className="ml-2 font-normal line-through opacity-60">{o.was} €</span> : null}</td><td className="py-3 pr-4">{o.advantage}</td><td className="py-3">{o.validity}</td></tr>)}
      </tbody></table></div>
      <p className="rounded-lg border border-border p-4"><strong>Bon à savoir :</strong> un bon ou un carnet peut être partagé (en couple ou en famille). Chaque séance est pour une personne : il suffit de donner son nom à la prise de rendez-vous.</p>

      <CareBooklets />

      <h2>Comment commander ?</h2>
      <p>1. <strong>Choisissez votre formule</strong> dans le formulaire ci-dessous.</p>
      <p>2. <strong>Réglez facilement :</strong> vous recevez nos coordonnées de paiement par e-mail (virement ou Payconiq).</p>
      <p>3. <strong>Recevez votre bon :</strong></p>
      <ul>
        <li><strong>Bon cadeau (1 soin) :</strong> envoyé en PDF dès réception du paiement, prêt à imprimer ou à offrir par e-mail.</li>
        <li><strong>Carnet de 3 ou 5 soins :</strong> nous vous appelons dans les 24 heures (jours ouvrables) après le paiement pour fixer ensemble votre premier rendez-vous (dans les 30 jours suivant l'achat) ; les séances suivantes s'utilisent à votre rythme pendant 2 ans.</li>
      </ul>
      <p className="rounded-lg border border-border p-3"><strong>Pour réserver :</strong> rendez-vous en ligne sur <Link to="/rendez-vous">ocoeurdupied.be/rendez-vous</Link> ou par téléphone au <a href="tel:+32476794309">0476 79 43 09</a> en indiquant le numéro du bon.</p>
      <p>4. <strong>Profitez du soin :</strong> le bénéficiaire réserve <Link to="/rendez-vous">en ligne</Link> ou au <a href="tel:+32476794309">0476 79 43 09</a> (du lundi au samedi de 9 h à 18 h) en citant le numéro du bon.</p>

      <h2 id="commander">Commander mon bon ou mon carnet</h2>
      <div className="grid gap-4 rounded-lg border border-border p-4">
        <label className="grid gap-1"><span>Votre choix *</span><select className="border border-border rounded-md p-3 bg-background" value={offer} onChange={(e) => setOffer(e.target.value)}>{offers.map((o) => <option key={o.id} value={o.id}>{o.label} ({o.price} €)</option>)}</select></label>
        <label className="grid gap-1"><span>Votre nom et prénom *</span><input className="border border-border rounded-md p-3 bg-background" autoComplete="name" value={buyer} onChange={(e) => setBuyer(e.target.value)} /></label>
        <label className="grid gap-1"><span>Votre e-mail *</span><input type="email" className="border border-border rounded-md p-3 bg-background" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="grid gap-1"><span>Votre téléphone *</span><input type="tel" className="border border-border rounded-md p-3 bg-background" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label className="grid gap-1"><span>Nom du bénéficiaire</span><input className="border border-border rounded-md p-3 bg-background" placeholder="Laissez vide si c'est pour vous" value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} /></label>
        <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1 }} />
        {status !== "sent" && <div className="help-actions"><Button type="button" variant="medical" size="medical" disabled={status === "sending"} onClick={submit}><Gift />{status === "sending" ? "Envoi en cours…" : "Commander mon bon / mon carnet"}</Button></div>}
        {status === "sent" && <p role="status" className="rounded-md bg-muted p-3"><strong>Merci pour votre commande !</strong> Elle nous est bien parvenue (référence {reference}). Vous allez recevoir rapidement par e-mail les informations de paiement (virement ou Payconiq). Une question ? Appelez le 0476 79 43 09 du lundi au samedi de 9 h à 18 h.</p>}
        {status === "error" && <p role="alert" className="rounded-md border border-border p-3">L'envoi n'a pas fonctionné. Vous pouvez <a href={mailto} className="underline">envoyer la commande depuis votre messagerie</a>, ou appeler le 0476 79 43 09 du lundi au samedi de 9 h à 18 h.</p>}
        {status === "idle" && <p className="text-sm opacity-80">Vous recevez un e-mail de confirmation, puis les informations de paiement.</p>}
      </div>
      <p className="text-sm opacity-80">En cas d'imprévu, un report de rendez-vous est possible par bon ou par carnet : voir les règles ci-dessous.</p>

      <h2>Ce que comprend un bon</h2>
      <p>Un bon correspond à <strong>une séance de soin de 45 minutes maximum</strong>, au cabinet comme à domicile. Si des pieds n'ont pas été soignés depuis longtemps, tout ne peut pas être réglé en une seule séance : c'est la praticienne qui évalue l'état des pieds et qui juge si un ou plusieurs autres rendez-vous sont nécessaires. Ces séances supplémentaires sont payées au tarif habituel (ou avec un autre bon).</p>
      <p>Nos praticiennes sont des pédicures médicales spécialisées, pas des médecins. Elles ne posent pas de diagnostic et ne prescrivent pas de traitement : si votre situation le demande, elles vous orientent vers votre médecin.</p>

      <h2>Reports et annulations : la règle est simple</h2>
      <div className="rounded-lg border border-border p-4">
        <p><strong>1. Un seul report ou une seule annulation par bon ou par carnet de soins</strong>, à condition de prévenir au moins 24 heures avant le rendez-vous (au 0476 79 43 09 ou en ligne).</p>
        <p><strong>2. Au-delà de ce report unique, la séance est considérée comme effectuée</strong> et elle est décomptée du bon ou du carnet.</p>
        <p><strong>3. Une séance annulée moins de 24 heures avant, ou un rendez-vous manqué, est considéré comme effectué</strong> et décompté.</p>
        <p><strong>Exception médicale :</strong> en cas d'hospitalisation ou de problème médical justifié par un certificat, la séance est reportée sans être décomptée, à chaque fois. Si la maladie empêche d'utiliser le bon ou le carnet avant sa date de fin, la validité est prolongée une fois de 6 mois, sur présentation du certificat. Si c'est la praticienne qui doit déplacer le rendez-vous, cela ne compte évidemment pas comme votre report.</p>
        <p><strong>En cas de décès :</strong> les séances restantes peuvent être utilisées par un proche désigné par la famille, jusqu'à la date de fin du bon ou du carnet.</p>
        <p>Pourquoi cette règle ? Chaque rendez-vous bloque une praticienne, souvent avec un déplacement prévu. Cette règle nous permet de garder des créneaux disponibles pour tous nos patients.</p>
      </div>

      <h2>Conditions</h2>
      <p>Bon cadeau : valable 2 ans à partir de la date d'achat, pour 1 séance de soin de 45 minutes maximum. Carnet de 3 ou 5 soins : valable 2 ans à partir de la date d'achat ; le 1er rendez-vous est à prendre dans les 30 jours suivant l'achat, les séances suivantes à votre rythme ; la praticienne vous conseille sur le bon intervalle entre deux soins. Reports et annulations : voir la règle ci-dessus (un seul report par bon ou par carnet ; au-delà, ou à moins de 24 h, la séance est décomptée). Bons émis par Ô Cœur du Pied. Un bon de 1 soin suit la même règle de report. Frais de stationnement éventuels en plus pour les soins à domicile. Non échangeable contre de l'argent. Non remboursable, sauf droit de rétractation légal de 14 jours après un achat en ligne si le bon n'a pas été utilisé.</p>
      <div className="help-actions"><Button asChild variant="medicalOutline" size="medical"><Link to="/rendez-vous"><CalendarDays />Vous avez un bon ? Prendre rendez-vous</Link></Button></div>
    </section>
  </main>;
}
