export const careItems = [
  { title: "Pédicure médicale", summary: "Une attention particulière portée à la peau et aux ongles, pour prendre soin de la santé de vos pieds.", detail: "Un soin de pédicure médicale commence par l’écoute de vos besoins et l’observation de vos pieds. La prise en charge est adaptée à leur état, avec une attention portée aux ongles, à la peau et aux zones d’inconfort. Les possibilités de soins sont discutées lors du rendez-vous." },
  { title: "Soins spécialisés", summary: "Une prise en charge adaptée aux besoins spécifiques de vos pieds et à votre situation personnelle.", detail: "Chaque pied et chaque situation sont différents. Un échange préalable permet de préciser votre demande, vos antécédents utiles au soin et les précautions nécessaires. Si votre situation nécessite un avis médical, une orientation vers un professionnel de santé peut être indiquée." },
  { title: "Prévention & conseils", summary: "Des conseils personnalisés pour préserver le confort de vos pieds et en prendre soin au quotidien.", detail: "L’attention portée à vos pieds se poursuit entre les rendez-vous. L’hygiène quotidienne, le choix de chaussures adaptées et l’observation régulière de la peau et des ongles participent à leur confort. Les conseils donnés sont adaptés à vos habitudes et aux besoins observés lors du soin." },
];

export const practiceIntro = [
  "Diplômée et passionnée par la santé du pied, je vous reçois au cabinet et me déplace à votre domicile (Bruxelles et Brabant flamand) pour une prise en charge experte, minutieuse et résolument humaine.",
  "Mon approche associe une rigueur clinique irréprochable — stricte observation des protocoles d’hygiène et de stérilisation — à une écoute attentive. Chaque pied est unique : je construis mon intervention sur-mesure pour vous offrir un soulagement durable et préserver votre mobilité au quotidien.",
];

export const commitment = "Qu’il s’agisse d’une urgence douloureuse, d’un soin d’entretien ou d’un accompagnement préventif, je m’engage à vous prodiguer des soins de précision dans une atmosphère bienveillante.";

export const careCoverage = "Soins de pédicurie médicale spécialisée au cabinet et à domicile (Bruxelles & Brabant flamand).";

export const serviceModes = [
  { title: "Au cabinet", text: "Un espace de soin dédié, dans le respect strict des protocoles d’hygiène et de stérilisation." },
  { title: "À domicile", text: "Une prestation ponctuelle et parfaitement équipée, à Bruxelles et dans le Brabant flamand." },
];

export const expertiseItems = [
  { title: "Soins de pédicurie médicale avancée", text: "Traitement minutieux des affections cutanées et unguéales : ongles incarnés, cors, durillons, callosités et prise en charge des mycoses." },
  { title: "Expertise pieds sensibles & à risques", text: "Suivi préventif et curatif rigoureux, particulièrement adapté aux patients diabétiques ou nécessitant une attention accrue." },
  { title: "Soins réparateurs & techniques de correction", text: "Protocoles ciblés pour soulager la douleur, corriger la courbure unguéale et favoriser la régénération cutanée." },
  { title: "Confort à domicile", text: "Une prestation haut de gamme, ponctuelle et parfaitement équipée, directement chez vous pour les personnes à mobilité réduite ou aux agendas exigeants." },
];

export const specializations = ["Enfant et adulte", "Ongles incarnés", "Orthonyxie", "Orthoplastie", "Pied du sportif", "Pied gériatrique"];

export function pageMeta(title: string, description: string) {
  return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] };
}
