// Secteurs de soins à domicile (remplacent les anciennes pages par commune).
// Liste modifiable : chaque code postal appartient à un seul secteur.
import { homeZones } from "./seo-local";

export type HomeSector = {
  slug: string;
  name: string;
  codes: string[];
  title: string;
  description: string;
  intro: string;
  access: string;
  care: string;
  faq: { q: string; a: string }[];
};

export const homeSectors: HomeSector[] = [
  {
    slug: "meise-grimbergen",
    name: "Z2 : Meise et Grimbergen (Meise, Wolvertem, Grimbergen, Humbeek, Beigem, Strombeek-Bever, Wemmel, Merchtem)",
    codes: ["1860", "1861", "1850", "1851", "1852", "1853", "1780", "1785"],
    title: "Pédicure à domicile à Meise, Grimbergen et Wemmel | Ô Cœur du Pied",
    description: "Soins de pédicure médicale spécialisée à domicile à Meise, Wolvertem, Grimbergen, Strombeek-Bever, Wemmel et Merchtem. Soin à domicile : 60 €.",
    intro: "C’est le secteur autour de notre cabinet. Beaucoup de nos patients d’ici viennent à l’Eeuwfeestlaan, mais certains préfèrent que nous venions chez eux : après une opération, quand la marche devient difficile, ou pour un parent qui ne sort plus beaucoup. Nous connaissons bien les villages et les quartiers de ce coin du Brabant flamand.",
    access: "Depuis le cabinet de Meise, ces communes sont les plus proches. Wolvertem, Grimbergen, Humbeek, Beigem et Strombeek-Bever se rejoignent par les routes locales ; Wemmel et Merchtem sont voisines. Cette proximité nous laisse souvent un peu plus de souplesse pour placer un rendez-vous à domicile dans la journée.",
    care: "Dans ce secteur, on nous demande surtout l’entretien régulier des ongles épais chez les seniors, les cors et durillons, et le suivi des pieds diabétiques. Les familles nous appellent aussi pour un parent qui vit encore seul à la maison : nous pouvons prévoir un rythme de visites et expliquer aux proches ce qu’il faut surveiller entre deux soins.",
    faq: [
      { q: "J’habite à côté du cabinet : vaut-il mieux venir à Meise ?", a: "Si vous pouvez vous déplacer, le soin au cabinet coûte 50 € et dure 45 minutes. Le domicile (60 €) est prévu pour les personnes qui ont du mal à sortir." },
      { q: "Pouvez-vous venir en maison de repos ?", a: "Appelez-nous au 0476 79 43 09 : nous vérifions avec vous et avec l’établissement ce qui est possible." },
      { q: "Faut-il prévoir une place de parking ?", a: "Oui si c’est possible. Les frais de parking éventuels sont à la charge du patient." },
    ],
  },
  {
    slug: "bruxelles-nord-ouest",
    name: "Z1 : Bruxelles Nord-Ouest (Jette, Ganshoren, Berchem-Sainte-Agathe, Koekelberg, Molenbeek-Saint-Jean, Laeken)",
    codes: ["1090", "1083", "1081", "1082", "1080", "1020"],
    title: "Pédicure à domicile à Jette, Laeken, Ganshoren | Ô Cœur du Pied",
    description: "Pédicure médicale spécialisée à domicile à Jette, Ganshoren, Koekelberg, Berchem-Sainte-Agathe, Molenbeek et Laeken. Soin à domicile : 60 €.",
    intro: "Jette, Ganshoren, Koekelberg, Berchem-Sainte-Agathe, Molenbeek-Saint-Jean et Laeken forment le côté nord-ouest de Bruxelles, juste au sud de Meise. Nous y soignons beaucoup de personnes en appartement, parfois sans ascenseur, pour qui descendre et prendre la voiture représente un vrai effort.",
    access: "Ces communes sont accessibles depuis Meise en passant par le nord de Bruxelles. Laeken et Jette sont les plus proches du cabinet. En ville, le stationnement est souvent la partie la plus compliquée : indiquez-nous dans les commentaires s’il y a un parking, une zone bleue ou un code d’accès à l’immeuble.",
    care: "Ici, les demandes portent souvent sur les ongles incarnés, les peaux sèches et les crevasses aux talons, et sur les soins des pieds des personnes âgées. Nous suivons aussi des patients après un traitement contre le cancer, quand la peau et les ongles sont devenus fragiles : le soin se fait en douceur, en tenant compte des consignes de l’équipe médicale.",
    faq: [
      { q: "J’habite au 4e étage sans ascenseur : est-ce un problème ?", a: "Non. Prévenez-nous simplement dans les commentaires pour que nous prévoyions le temps nécessaire." },
      { q: "Mon code postal est 1000 : pouvez-vous venir ?", a: "La réservation en ligne n’est pas possible pour 1000. Appelez le 0476 79 43 09 pour en parler." },
      { q: "Qui paie le parking ?", a: "Les frais de parking éventuels sont à la charge du patient. Le soin à domicile coûte 60 €." },
    ],
  },
  {
    slug: "bruxelles-nord-et-nord-est",
    name: "Z3 : Bruxelles Nord et Nord-Est, Vilvoorde et Zaventem (Neder-Over-Heembeek, Haren, Evere, Schaerbeek, Vilvoorde, Peutie, Machelen, Diegem, Steenokkerzeel, Zaventem, Sint-Stevens-Woluwe)",
    codes: ["1120", "1130", "1140", "1030", "1800", "1801", "1830", "1831", "1820", "1930", "1932"],
    title: "Pédicure à domicile à Schaerbeek, Evere, Vilvorde | Ô Cœur du Pied",
    description: "Pédicure médicale spécialisée à domicile à Neder-Over-Heembeek, Haren, Evere, Schaerbeek, Vilvorde, Machelen, Steenokkerzeel et Zaventem. 60 €.",
    intro: "Ce secteur va de Neder-Over-Heembeek et Haren jusqu’à Schaerbeek et Evere, et déborde côté flamand vers Vilvorde, Peutie, Machelen, Diegem, Steenokkerzeel, Zaventem et Sint-Stevens-Woluwe. C’est un mélange de quartiers urbains et de communes plus calmes, avec beaucoup de maisons familiales.",
    access: "Depuis Meise, nous rejoignons ces communes par le nord-est, le long du canal et vers Vilvorde. Schaerbeek et Evere demandent plus de temps à cause de la circulation en ville : réserver tôt dans la semaine aide à trouver un créneau qui convient.",
    care: "On nous demande souvent ici des soins pour cors et durillons chez des personnes qui travaillent debout, des ongles abîmés chez les sportifs, et le suivi des pieds diabétiques. Pour les seniors, nous proposons un entretien régulier des ongles et de la peau, avec des conseils simples pour les proches.",
    faq: [
      { q: "Venez-vous aussi à Peutie et Diegem ?", a: "Oui, ces sections font partie du secteur. Indiquez bien votre code postal dans le formulaire." },
      { q: "Combien de temps dure la visite ?", a: "Nous réservons au moins une heure pour un soin à domicile, déplacement et installation compris." },
      { q: "Comment payer ?", a: "À la fin du soin, en espèces ou par application mobile (Bancontact, Payconiq ou QR code)." },
    ],
  },
  {
    slug: "ouest-dilbeek-asse",
    name: "Z4 : Ouest : Dilbeek et Asse (Dilbeek, Itterbeek, Grand-Bigard, Schepdaal, Asse, Zellik)",
    codes: ["1700", "1701", "1702", "1703", "1730", "1731"],
    title: "Pédicure à domicile à Dilbeek, Asse et Zellik | Ô Cœur du Pied",
    description: "Pédicure médicale spécialisée à domicile à Dilbeek, Itterbeek, Grand-Bigard, Schepdaal, Asse et Zellik. Soin à domicile : 60 €.",
    intro: "À l’ouest de Bruxelles, Dilbeek, Itterbeek, Grand-Bigard, Schepdaal, Asse et Zellik sont des communes résidentielles où vivent beaucoup de familles et de personnes âgées dans leur maison. Les soins à domicile y permettent de garder un suivi régulier sans dépendre d’un proche pour le transport.",
    access: "Ces communes se trouvent à l’ouest de Meise. Asse et Zellik sont les plus proches ; Dilbeek et ses sections sont un peu plus au sud. Les rues sont souvent plus faciles pour se garer qu’au centre de Bruxelles, mais signalez-nous les travaux ou les accès particuliers.",
    care: "Dans ce secteur, les demandes concernent surtout les ongles épais ou déformés, les peaux dures sous le pied et le suivi des personnes diabétiques. Nous recevons aussi des demandes pour des parents qui ne peuvent plus couper eux-mêmes leurs ongles : un rythme de visites régulier évite que la gêne ne s’installe.",
    faq: [
      { q: "Mon parent vit seul à Asse : puis-je réserver pour lui ?", a: "Oui. Réservez en ligne avec ses coordonnées ou appelez le 0476 79 43 09. Un proche peut être présent pendant le soin." },
      { q: "Faut-il préparer quelque chose ?", a: "Une chaise stable, un bon éclairage et, si possible, la liste des traitements." },
      { q: "Le parking est-il compris ?", a: "Non. Les frais de parking éventuels sont à la charge du patient." },
    ],
  },
  {
    slug: "bruxelles-est",
    name: "Z5 : Bruxelles Est, Kraainem, Tervuren et Kortenberg (Woluwe-Saint-Lambert, Woluwe-Saint-Pierre, Etterbeek, Auderghem, Watermael-Boitsfort, Kraainem, Wezembeek-Oppem, Sterrebeek, Tervuren, Kortenberg, Erps-Kwerps, Everberg)",
    codes: ["1200", "1150", "1040", "1160", "1170", "1950", "1970", "1933", "3080", "3070", "3071", "3078"],
    title: "Pédicure à domicile à Woluwe, Etterbeek, Tervuren | Ô Cœur du Pied",
    description: "Pédicure médicale spécialisée à domicile à Woluwe, Etterbeek, Auderghem, Watermael-Boitsfort, Kraainem, Wezembeek, Tervuren et Kortenberg. 60 €.",
    intro: "Ce secteur réunit l’est de Bruxelles (Woluwe-Saint-Lambert, Woluwe-Saint-Pierre, Etterbeek, Auderghem, Watermael-Boitsfort) et les communes voisines du Brabant flamand : Kraainem, Wezembeek-Oppem, Sterrebeek, Tervuren, Kortenberg, Erps-Kwerps et Everberg. Nous y suivons de nombreux seniors qui préfèrent rester chez eux.",
    access: "C’est un secteur plus éloigné du cabinet de Meise. Nous y regroupons les visites pour limiter les trajets : si vous êtes souple sur le jour, dites-le dans les commentaires, cela nous aide à vous proposer un créneau plus rapidement.",
    care: "Les demandes les plus fréquentes ici : l’entretien des ongles chez les personnes âgées, les cors entre les orteils, et le suivi des pieds fragiles pendant ou après un traitement lourd. Nous adaptons chaque soin à votre état de santé et nous vous orientons vers votre médecin si quelque chose nous inquiète.",
    faq: [
      { q: "Tervuren et Kortenberg sont loin de Meise : venez-vous vraiment ?", a: "Oui, ces communes font partie du secteur. Les créneaux affichés en ligne tiennent déjà compte du déplacement." },
      { q: "Je ne trouve pas de créneau en ligne.", a: "Appelez le 0476 79 43 09 : nous cherchons avec vous une solution." },
      { q: "Combien coûte le soin ?", a: "60 € à domicile. Les frais de parking éventuels sont à la charge du patient." },
    ],
  },
  {
    slug: "bruxelles-sud",
    name: "Z6 : Bruxelles Sud (Ixelles, Saint-Gilles, Anderlecht, Forest, Uccle)",
    codes: ["1050", "1060", "1070", "1190", "1180"],
    title: "Pédicure à domicile à Ixelles, Uccle, Forest | Ô Cœur du Pied",
    description: "Pédicure médicale spécialisée à domicile à Ixelles, Saint-Gilles, Anderlecht, Forest et Uccle. Soin à domicile : 60 €.",
    intro: "Ixelles, Saint-Gilles, Anderlecht, Forest et Uccle forment le sud de Bruxelles. Les logements y sont variés : maisons de maître, appartements, résidences-services. Nous venons chez vous avec tout le matériel stérilisé, comme au cabinet.",
    access: "Depuis Meise, il faut traverser Bruxelles ou passer par le ring pour rejoindre ces communes. C’est pourquoi nous réservons au moins une heure par visite. En ville, le stationnement est souvent payant : précisez-nous les possibilités près de chez vous.",
    care: "Dans ce secteur, nous soignons souvent des ongles incarnés, des crevasses aux talons et des pieds de personnes âgées. Nous accompagnons aussi des patients diabétiques qui ont besoin d’un suivi régulier et sûr, et des personnes dont la peau est fragilisée par un traitement.",
    faq: [
      { q: "J’habite une résidence-service à Uccle : est-ce possible ?", a: "Oui, en général. Indiquez le nom de la résidence et l’accès dans les commentaires." },
      { q: "Qui paie le stationnement ?", a: "Les frais de parking éventuels sont à la charge du patient." },
      { q: "Peut-on réserver le jour même ?", a: "Une réservation à moins de 24 h demande un acompte. Le plus simple est d’appeler le 0476 79 43 09." },
    ],
  },
  {
    slug: "sud-ouest-halle",
    name: "Z7 : Sud-Ouest : Sint-Pieters-Leeuw, Beersel et Halle (Sint-Pieters-Leeuw, Ruisbroek, Vlezenbeek, Drogenbos, Linkebeek, Beersel, Lot, Alsemberg, Dworp, Huizingen, Halle, Buizingen, Lembeek)",
    codes: ["1600", "1601", "1602", "1620", "1630", "1500", "1501", "1502", "1650", "1651", "1652", "1653", "1654"],
    title: "Pédicure à domicile à Halle, Beersel, Drogenbos | Ô Cœur du Pied",
    description: "Pédicure médicale spécialisée à domicile à Sint-Pieters-Leeuw, Drogenbos, Linkebeek, Beersel, Alsemberg et Halle. Soin à domicile : 60 €.",
    intro: "Ce secteur s’étend au sud-ouest de Bruxelles : Sint-Pieters-Leeuw, Ruisbroek, Vlezenbeek, Drogenbos, Linkebeek, Beersel, Lot, Alsemberg, Dworp, Huizingen, et plus loin Halle, Buizingen et Lembeek. Beaucoup de patients y vivent dans des villages calmes, parfois loin d’un cabinet de soins.",
    access: "C’est l’un des secteurs les plus éloignés de Meise. Nous y organisons les visites par tournée. Si vous avez une préférence de jour ou d’horaire, notez-la dans les commentaires : cela nous aide à regrouper les soins dans le même coin.",
    care: "On nous demande ici surtout un suivi régulier pour les seniors, les soins des cors et durillons, et la surveillance des pieds sensibles ou diabétiques. Quand une situation demande un avis médical, nous vous le disons clairement et nous vous orientons vers votre médecin.",
    faq: [
      { q: "Venez-vous jusqu’à Halle et Lembeek ?", a: "Oui, Halle (1500), Buizingen (1501) et Lembeek (1502) font partie du secteur." },
      { q: "Le soin est-il le même qu’au cabinet ?", a: "Oui : mêmes instruments stérilisés et mêmes règles d’hygiène." },
      { q: "Combien coûte la visite ?", a: "60 € à domicile, frais de parking éventuels à la charge du patient." },
    ],
  },
  {
    slug: "sud-est-rhode-overijse",
    name: "Z8 : Sud-Est (Rhode-Saint-Genèse, Hoeilaart, Overijse)",
    codes: ["1640", "1560", "3090"],
    title: "Pédicure à domicile à Rhode-Saint-Genèse, Overijse | Ô Cœur du Pied",
    description: "Pédicure médicale spécialisée à domicile à Rhode-Saint-Genèse, Hoeilaart et Overijse, au sud-est de Bruxelles. Soin à domicile : 60 €.",
    intro: "Rhode-Saint-Genèse, Hoeilaart et Overijse sont des communes vertes au bord de la forêt de Soignes. Les maisons y sont souvent éloignées les unes des autres, et pour une personne qui ne conduit plus, aller chez un soignant peut vite devenir compliqué. Le soin à domicile garde le suivi possible.",
    access: "C’est le secteur le plus au sud-est par rapport au cabinet de Meise. Nous y regroupons les rendez-vous pour limiter les trajets. Merci de bien indiquer l’adresse complète et, si besoin, comment trouver la maison.",
    care: "Les demandes portent surtout sur l’entretien des ongles épais, les peaux sèches et les crevasses, et le suivi des pieds diabétiques ou fragilisés par un traitement. Nous prenons le temps d’expliquer les gestes à faire entre deux visites, au patient comme à ses proches.",
    faq: [
      { q: "Ma maison est difficile à trouver.", a: "Notez dans les commentaires un repère ou les indications d’accès. Nous vous appellerons si besoin." },
      { q: "Peut-on prévoir des visites régulières ?", a: "Oui. Nous fixons ensemble le rythme selon l’état de vos pieds." },
      { q: "Combien coûte le soin ?", a: "60 € à domicile. Les frais de parking éventuels sont à la charge du patient." },
    ],
  },
];

homeSectors.sort((a, b) => Number(a.name.slice(1,2)) - Number(b.name.slice(1,2)));

export const sectorFromAddress = (address: string) => {
  const postalCode = address.match(/(?:^|[,\s])(\d{4})(?=\s|,|$)/)?.[1];
  return postalCode ? sectorForCode(postalCode) : undefined;
};
export const sectorBySlug = (slug: string) => homeSectors.find((s) => s.slug === slug);
export const sectorForCode = (code: string) => homeSectors.find((s) => s.codes.includes(code));
export const sectorZones = (s: HomeSector) => homeZones.filter((z) => s.codes.includes(z.code));
export function shortSectorLabel(code: string): string | null {
  const sector = sectorForCode(code.trim());
  if (!sector) return null;
  const beforeParens = sector.name.split("(")[0]?.trim() ?? sector.name;
  return beforeParens.replace(/^Z(\d+)\s*:\s*/i, "Zone Z$1 · ");
}
/** Public-site label: only the communes, without internal zone codes or sector names. */
export function publicSectorLabel(s: HomeSector): string {
  const m = s.name.match(/\(([^)]*)\)\s*$/);
  return (m?.[1] ?? s.name.replace(/^Z\d+\s*:\s*/i, "")).trim();
}
