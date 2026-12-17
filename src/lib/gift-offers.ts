/** Bons cadeaux et carnets de soins (décision de Sophie, 16–17/12/2026). */
export type GiftOffer = { id: string; label: string; price: number; was?: number; advantage: string; validity: string };
export const GIFT_OFFERS: readonly GiftOffer[] = [
  { id: "cab-1", label: "Bon cadeau – 1 soin au cabinet (Meise)", price: 50, advantage: "Idéal pour découvrir ou offrir", validity: "2 ans" },
  { id: "dom-1", label: "Bon cadeau – 1 soin à domicile", price: 60, advantage: "Aucun déplacement pour le bénéficiaire", validity: "2 ans" },
  { id: "cab-3", label: "Carnet de 3 soins au cabinet", price: 140, was: 150, advantage: "10 € offerts + séances planifiées", validity: "2 ans" },
  { id: "dom-3", label: "Carnet de 3 soins à domicile", price: 170, was: 180, advantage: "10 € offerts + séances planifiées", validity: "2 ans" },
  { id: "cab-5", label: "Carnet de 5 soins au cabinet", price: 225, was: 250, advantage: "25 € offerts + séances planifiées", validity: "2 ans" },
  { id: "dom-5", label: "Carnet de 5 soins à domicile", price: 270, was: 300, advantage: "30 € offerts + séances planifiées", validity: "2 ans" },
];
export const GIFT_ORDER_EMAIL = "info.ocdp@gmail.com";
/** Boîtes qui reçoivent chaque commande (info.ocdp + Sophie, dont la boîte reçoit déjà les e-mails du site). */
export const GIFT_ORDER_RECIPIENTS = ["info.ocdp@gmail.com", "sophielincz.ocdp@gmail.com"] as const;
export function giftOffer(id: string) {
  return GIFT_OFFERS.find((o) => o.id === id);
}
