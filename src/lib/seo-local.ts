import zones from "@/data/coverage-zones.json";

export type Zone = { code: string; name: string; lat: number; lng: number };

export function zoneSlug(z: Pick<Zone, "code" | "name">) {
  return `${(z.name.split("/")[0] ?? z.name).trim()}-${z.code}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
export const homeZones = (zones as Zone[]).map((z) => ({ ...z, slug: zoneSlug(z), region: z.code.startsWith("1") && Number(z.code) < 1300 ? "Bruxelles" : "Brabant flamand" }));
export const zoneBySlug = (slug: string) => homeZones.find((z) => z.slug === slug);

export type Article = { slug: string; title: string; h1: string; description: string; sections: { h: string; p: string[] }[]; care?: string };
export const articles: Article[] = [
  { slug: "ongle-incarne-que-faire", title: "Ongle incarné : que faire et quand consulter ? | Ô Cœur du Pied", h1: "Ongle incarné : que faire ?", description: "Les bons gestes face à un ongle incarné, les erreurs à éviter et quand consulter une pédicure médicale ou un médecin.", care: "ongle-incarne", sections: [
    { h: "Reconnaître un ongle incarné", p: ["Le bord de l’ongle s’enfonce dans la peau, le plus souvent au gros orteil. La zone devient rouge, gonflée et douloureuse, surtout dans une chaussure fermée."] },
    { h: "Les bons gestes", p: ["Coupez les ongles droits, sans arrondir les coins et sans les couper trop court.", "Portez des chaussures assez larges à l’avant et des chaussettes propres et sèches.", "Gardez le pied propre et sec."] },
    { h: "Ce qu’il vaut mieux éviter", p: ["Ne creusez pas sous l’ongle avec des ciseaux ou une pince. Vous risquez de blesser la peau et de favoriser une infection."] },
    { h: "Quand consulter ?", p: ["Prenez rendez-vous si la douleur revient souvent. Consultez rapidement un médecin en cas de pus, de fièvre, de rougeur qui s’étend ou si vous êtes diabétique."] } ] },
  { slug: "hygiene-quotidienne-des-pieds", title: "Hygiène quotidienne des pieds : les bons gestes | Ô Cœur du Pied", h1: "L’hygiène quotidienne des pieds", description: "Laver, sécher, observer : une routine simple pour garder des pieds en bonne santé au quotidien.", sections: [
    { h: "Laver chaque jour", p: ["Lavez vos pieds à l’eau tiède avec un savon doux. Évitez les bains de pieds trop longs qui ramollissent la peau."] },
    { h: "Bien sécher, surtout entre les orteils", p: ["L’humidité entre les orteils favorise les mycoses. Séchez soigneusement en tamponnant avec une serviette propre."] },
    { h: "Changer de chaussettes", p: ["Préférez des chaussettes en coton ou en laine, changées tous les jours. Alternez vos paires de chaussures pour qu’elles sèchent."] },
    { h: "Observer ses pieds", p: ["Regardez vos pieds régulièrement, avec un miroir si besoin. Une plaie, une rougeur ou un changement de couleur doit être signalé."] } ] },
  { slug: "hydratation-peau-seche-crevasses", title: "Peau sèche et crevasses : bien hydrater ses pieds | Ô Cœur du Pied", h1: "Hydrater ses pieds : peau sèche et crevasses", description: "Pourquoi la peau des pieds se dessèche, comment l’hydrater et quand les crevasses demandent un soin.", care: "peau-seche-et-crevasses", sections: [
    { h: "Pourquoi la peau se dessèche", p: ["Avec l’âge, le froid, certaines chaussures ouvertes ou certains traitements, la peau du talon devient plus sèche et peut se fendre."] },
    { h: "Une crème chaque jour", p: ["Appliquez une crème adaptée aux pieds sur une peau propre, de préférence le soir. Évitez d’en mettre entre les orteils."] },
    { h: "Ne pas râper trop fort", p: ["Une râpe trop agressive ou une lame peut abîmer la peau. Une pédicure médicale retire la corne en douceur et en sécurité."] },
    { h: "Quand consulter ?", p: ["Si une crevasse saigne, fait mal ou ne guérit pas, ou si vous êtes diabétique, demandez un avis professionnel."] } ] },
  { slug: "suivi-des-pieds-seniors", title: "Pieds des seniors : un suivi régulier et adapté | Ô Cœur du Pied", h1: "Le suivi des pieds chez les seniors", description: "Avec l’âge, couper ses ongles et surveiller ses pieds devient difficile. Pourquoi un suivi régulier, au cabinet ou à domicile, aide à rester mobile.", care: "pieds-des-seniors", sections: [
    { h: "Des gestes qui deviennent difficiles", p: ["Se pencher, bien voir ses pieds ou couper des ongles épais n’est pas toujours facile. Un soin régulier évite les blessures et les douleurs."] },
    { h: "Confort et équilibre", p: ["Des pieds sans douleur aident à marcher plus sereinement. Des cors ou des ongles trop longs peuvent gêner la marche."] },
    { h: "Le soin à domicile", p: ["Si se déplacer est compliqué, la praticienne peut venir chez vous, dans les communes desservies. Les frais de parking éventuels sont à la charge du patient."] },
    { h: "À signaler", p: ["Prévenez un médecin en cas de plaie, de changement de couleur du pied ou de douleur inhabituelle."] } ] },
  { slug: "prevention-pieds-sensibles", title: "Pieds sensibles et diabétiques : prévention au quotidien | Ô Cœur du Pied", h1: "Prévenir les problèmes des pieds sensibles", description: "Diabète, circulation, traitements : les gestes de prévention pour protéger des pieds sensibles et les signes qui doivent alerter.", care: "pieds-sensibles-et-diabetiques", sections: [
    { h: "Pourquoi certains pieds sont plus fragiles", p: ["Le diabète, une mauvaise circulation ou certains traitements peuvent réduire la sensibilité du pied. Une petite blessure peut alors passer inaperçue."] },
    { h: "Les gestes de prévention", p: ["Examinez vos pieds chaque jour. Ne marchez pas pieds nus. Vérifiez l’intérieur de vos chaussures avant de les mettre.", "Ne coupez pas vous-même les cors et ne retirez pas la corne avec une lame."] },
    { h: "Un suivi régulier", p: ["Un soin régulier par une pédicure médicale aide à repérer tôt les zones à risque. Notre guide imprimable « pieds à risques » rappelle les bons réflexes."] },
    { h: "Les signes qui doivent alerter", p: ["Plaie, ampoule, rougeur, chaleur, gonflement ou changement de couleur : contactez rapidement votre médecin. En cas d’urgence grave, appelez le 112."] } ] },
];
export const articleBySlug = (s: string) => articles.find((a) => a.slug === s);
