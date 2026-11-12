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
  { slug: "hydratation-peau-seche-crevasses", title: "Peau sèche et crevasses : bien hydrater ses pieds | Ô Cœur du Pied", h1: "Prévention et entretien : préserver l'intégrité de votre peau au quotidien", description: "Pourquoi la peau des pieds se dessèche, comment l’hydrater et quand les crevasses demandent un soin.", care: "peau-seche-et-crevasses", sections: [
    { h: "Comprendre la sécheresse cutanée", p: ["Le talon et les zones d'appui sont naturellement pauvres en glandes sébacées. Sous l'effet des frottements, du port de chaussures ouvertes, des variations climatiques ou de certains traitements, l'épiderme s'épaissit pour se défendre, perd en élasticité et risque de se fissurer."] },
    { h: "L'hydratation quotidienne ciblée", p: ["Appliquez chaque jour, idéalement le soir, un soin émollient spécifiquement formulé pour les pieds sur une peau propre et sèche. Veillez à ne pas appliquer de crème entre les orteils afin d'éviter toute macération."] },
    { h: "Proscrire les instruments abrasifs", p: ["L'utilisation de râpes agressives ou de lames à domicile crée un effet rebond — la peau s'épaissit davantage en réaction — et expose à un risque élevé de blessure. Un débridement réalisé par nos soins permet d'éliminer l'hyperkératose en toute sécurité."] },
    { h: "Agir dès les premiers signes", p: ["Dès qu'une fissure devient sensible, profonde ou s'inscrit dans un contexte de fragilité cutanée (diabète, troubles circulatoires), une prise en charge professionnelle rapide permet de traiter la lésion et de restaurer la barrière cutanée en toute sécurité."] } ] },
  { slug: "suivi-des-pieds-seniors", title: "Pieds des seniors : un suivi régulier et adapté | Ô Cœur du Pied", h1: "Le suivi podologique chez les seniors : préserver l'autonomie et la mobilité", description: "Avec l’âge, couper ses ongles et surveiller ses pieds devient difficile. Pourquoi un suivi régulier, au cabinet ou à domicile, aide à rester mobile.", care: "pieds-des-seniors", sections: [
    { h: "", p: ["Un suivi régulier en pédicure médicale permet de compenser les difficultés d'entretien quotidien, de prévenir les douleurs d'appui et de sécuriser la marche au fil du temps."] },
    { h: "Compenser la perte de souplesse et d'accessibilité", p: ["Avec l'âge, la diminution de la souplesse articulaire, la baisse de l'acuité visuelle et l'épaississement naturel des ongles rendent les soins d'hygiène autonomes complexes et risqués. Une prise en charge régulière permet d'entretenir les ongles et la peau en toute sécurité, prévenant ainsi les microtraumatismes liés à une coupe inadaptée."] },
    { h: "Prévenir les douleurs et sécuriser l'équilibre", p: ["La moindre gêne plantaire — conflit unguéal, cor ou hyperkératose — modifie inconsciemment la posture et les appuis, augmentant le risque de chute. Maintenir des pieds indolores est essentiel pour conserver une marche stable et sereine."] },
    { h: "Une prise en charge souple, au cabinet ou à domicile", p: ["Lorsque les déplacements deviennent contraignants, notre équipe intervient directement à domicile (à Bruxelles et dans le Brabant flamand) avec le même niveau d'exigence qu'au cabinet (frais de parking éventuels à la charge du patient)."] },
    { h: "La vigilance au quotidien", p: ["Ce suivi régulier assure une surveillance attentive de l'état cutané et permet d'orienter rapidement vers le médecin traitant dès l'apparition d'une lésion inhabituelle ou d'un trouble vasculaire."] } ] },
  { slug: "prevention-pieds-sensibles", title: "Pieds sensibles et diabétiques : prévention au quotidien | Ô Cœur du Pied", h1: "Prévention et sécurité : protéger les pieds sensibles et à risques", description: "Diabète, circulation, traitements : les gestes de prévention pour protéger des pieds sensibles et les signes qui doivent alerter.", care: "pieds-sensibles-et-diabetiques", sections: [
    { h: "", p: ["Certaines pathologies et traitements (diabète, oncologie, troubles circulatoires ou sensitifs) exigent une attention quotidienne rigoureuse pour prévenir les complications cutanées."] },
    { h: "Comprendre la vulnérabilité cutanée et sensitive", p: ["Le diabète, les troubles de la circulation sanguine, les suivis oncologiques ou les neuropathies altèrent la sensibilité protectrice et les capacités de cicatrisation. Dans ces contextes, une lésion minime ou un frottement ignoré peuvent évoluer rapidement."] },
    { h: "Les règles d'or de la prévention quotidienne", p: ["Inspecter quotidiennement l'ensemble du pied, proscrire absolument le recours à des instruments tranchants, des lames ou des coricides chimiques à la maison, et éviter de marcher pieds nus."] },
    { h: "Le rôle clé du suivi podologique spécialisé", p: ["Des visites régulières au cabinet ou à domicile permettent d'entretenir les zones de fragilité en toute sécurité, de décharger les pressions et de repérer précocement toute anomalie cutanée ou unguéale."] },
    { h: "La vigilance et l'orientation médicale", p: ["Toute modification anormale (plaie, fissure, rougeur persistante, chaleur locale, œdème ou changement de coloration) doit faire l'objet d'une consultation rapide auprès de votre médecin traitant ou spécialiste."] } ] },
];
export const articleBySlug = (s: string) => articles.find((a) => a.slug === s);
