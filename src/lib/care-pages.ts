// Pages de soins détaillées (référencement local). Contenu sans promesse médicale.
export type CarePage = { slug: string; title: string; h1: string; description: string; intro: string[]; steps: string[]; doctor: string[]; faq: { q: string; a: string }[] };

export const MEDICAL_REMINDER = "Nos soins ne remplacent pas un avis médical : en cas de plaie qui ne guérit pas, de rougeur, de chaleur ou de fièvre, consultez votre médecin.";

export const carePages: CarePage[] = [
  {
    slug: "ongle-incarne", title: "Ongle incarné à Meise : soin de pédicure", h1: "Soin de l’ongle incarné, au cabinet à Meise ou à domicile",
    description: "Ongle incarné douloureux ? Soin doux de pédicure médicale au cabinet à Meise ou à domicile, Bruxelles et Brabant flamand. Rendez-vous en ligne.",
    intro: ["Un ongle incarné, c’est le bord de l’ongle qui s’enfonce dans la peau autour de lui. Il touche souvent le gros orteil. La zone devient sensible, parfois rouge ou gonflée, et marcher ou porter des chaussures peut devenir désagréable.", "Les causes sont variées : ongles coupés trop courts ou en arrondi, chaussures trop serrées, forme naturelle de l’ongle, petits chocs répétés ou transpiration. Chez certaines personnes, le problème revient régulièrement."],
    steps: ["Nous commençons par écouter ce que vous ressentez et regarder l’orteil concerné.", "Le bord de l’ongle est dégagé avec douceur, à l’aide d’instruments stérilisés, pour soulager la pression sur la peau.", "Le sillon est nettoyé et, si besoin, protégé par un petit pansement.", "Nous vous donnons des conseils simples : comment couper vos ongles, quelles chaussures choisir. Si l’ongle s’incarne souvent, une orthonyxie (petite agrafe qui guide la pousse de l’ongle) peut être discutée."],
    doctor: ["L’orteil est très rouge, chaud, gonflé ou laisse s’écouler du pus.", "Vous avez de la fièvre.", "Vous êtes diabétique, vous avez une mauvaise circulation ou vous prenez un traitement qui fragilise la peau : demandez l’avis de votre médecin rapidement."],
    faq: [{ q: "Le soin est-il douloureux ?", a: "Le geste est doux et progressif. Dites-nous à tout moment si vous ressentez une gêne : nous adaptons le soin." }, { q: "Combien de séances faut-il ?", a: "Cela dépend de chaque situation. Nous en parlons avec vous après le premier soin." }, { q: "Puis-je venir si l’orteil est infecté ?", a: "En cas de signes d’infection (pus, forte rougeur, fièvre), consultez d’abord votre médecin." }],
  },
  {
    slug: "cors-et-durillons", title: "Cors et durillons à Meise : pédicure médicale", h1: "Soin des cors et durillons, au cabinet ou à domicile",
    description: "Cors, durillons et callosités : soin doux de pédicure médicale à Meise et à domicile (Bruxelles, Brabant flamand). Conseils de chaussage inclus.",
    intro: ["Un durillon est une zone de peau épaisse et dure, souvent sous l’avant du pied ou au talon. Un cor est plus petit et plus profond : il se forme souvent sur ou entre les orteils et peut être très sensible.", "Les deux apparaissent là où la peau subit des frottements ou des pressions répétées : chaussures trop étroites, talons hauts, orteils en griffe, façon de marcher. La peau s’épaissit pour se protéger, ce qui finit par gêner."],
    steps: ["Nous observons vos pieds, vos chaussures et les zones d’appui.", "La peau épaissie est réduite délicatement, couche par couche, avec des instruments stérilisés.", "Le cor est retiré avec précision lorsque c’est possible.", "Une protection (par exemple en silicone, appelée orthoplastie) peut être proposée pour limiter les frottements.", "Nous terminons par une crème hydratante et des conseils pour espacer les récidives."],
    doctor: ["Une plaie, une ampoule ou une zone noire apparaît sous un cor ou un durillon.", "La zone est rouge, chaude ou très douloureuse.", "Vous êtes diabétique : n’utilisez jamais de coricide ni d’objet tranchant vous-même."],
    faq: [{ q: "Les cors reviennent-ils ?", a: "Ils peuvent revenir si la cause (frottement, pression) reste présente. Des chaussures adaptées et un entretien régulier aident beaucoup." }, { q: "Puis-je utiliser des pansements coricides ?", a: "Nous les déconseillons, surtout pour les pieds sensibles : ils peuvent abîmer la peau saine." }, { q: "Tous les combien faut-il revenir ?", a: "Le rythme dépend de votre peau. Nous vous conseillons lors du rendez-vous." }],
  },
  {
    slug: "peau-seche-et-crevasses", title: "Peau sèche et crevasses aux talons | Ô Cœur du Pied", h1: "Peau sèche et crevasses des talons : soins et conseils",
    description: "Talons secs et crevasses : soin doux de pédicure médicale à Meise et à domicile, Bruxelles et Brabant flamand. Conseils d’hydratation au quotidien.",
    intro: ["La peau des pieds peut devenir très sèche, surtout aux talons. Avec le temps, elle durcit et de petites fentes, les crevasses, peuvent apparaître. Elles tirent, accrochent les collants et deviennent parfois douloureuses.", "Plusieurs choses peuvent y contribuer : l’âge, le froid, les chaussures ouvertes, la station debout, certaines maladies ou certains traitements. Un entretien doux et régulier aide à garder une peau souple."],
    steps: ["Nous regardons l’état de la peau et la profondeur des crevasses.", "La corne autour des fissures est réduite délicatement pour soulager les tensions.", "La peau est nettoyée puis hydratée.", "Nous vous montrons comment entretenir vos talons à la maison : crème adaptée, gestes simples, chaussures."],
    doctor: ["Une crevasse saigne, s’ouvre davantage ou ne se referme pas.", "La zone devient rouge, chaude ou gonflée.", "Vous êtes diabétique ou vous avez une circulation fragile."],
    faq: [{ q: "Quelle crème utiliser ?", a: "Nous vous conseillons lors du soin, selon l’état de votre peau. L’important est d’hydrater régulièrement." }, { q: "Puis-je utiliser une râpe ?", a: "Doucement et sur peau sèche seulement. Évitez les lames et les râpes trop agressives." }, { q: "Les crevasses guérissent-elles vite ?", a: "Cela varie d’une personne à l’autre. La régularité des soins à la maison compte beaucoup." }],
  },
  {
    slug: "pieds-des-seniors", title: "Pédicure pour seniors à domicile et à Meise", h1: "Soins des pieds des seniors, au cabinet ou à domicile",
    description: "Pédicure médicale pour les personnes âgées : ongles épais, peau fragile, confort de marche. Au cabinet à Meise ou à domicile, Bruxelles et Brabant flamand.",
    intro: ["Avec l’âge, les pieds changent. Les ongles deviennent souvent plus épais et plus difficiles à couper. La peau s’affine, sèche plus vite, et il devient parfois compliqué de se pencher pour soigner ses pieds.", "Prendre soin de ses pieds aide à garder le confort de marche, l’équilibre et l’autonomie. Lorsque se déplacer est difficile, nous pouvons venir à domicile, à Bruxelles et dans le Brabant flamand."],
    steps: ["Nous prenons le temps de faire connaissance : santé générale, traitements, chaussures, habitudes.", "Les ongles sont coupés et amincis avec douceur s’ils sont épais.", "Les zones de corne et de frottement sont soulagées.", "La peau est hydratée, puis nous donnons des conseils à vous et, si vous le souhaitez, à vos proches.", "À domicile, nous apportons tout le matériel stérilisé nécessaire."],
    doctor: ["Une plaie ne guérit pas ou une zone change de couleur.", "Un pied est enflé, rouge, chaud ou douloureux.", "Vous chutez plus souvent ou ressentez des engourdissements."],
    faq: [{ q: "Un proche peut-il être présent ?", a: "Oui, bien sûr. Sa présence est même utile pour partager les conseils." }, { q: "Comment réserver pour un parent ?", a: "Vous pouvez réserver en ligne en indiquant ses coordonnées, ou nous appeler au 0476 79 43 09." }, { q: "Faut-il préparer quelque chose ?", a: "Une chaise stable, un bon éclairage et, si possible, la liste des traitements suffisent." }],
  },
  {
    slug: "pieds-sensibles-et-diabetiques", title: "Pied diabétique et pieds sensibles | Ô Cœur du Pied", h1: "Prévention pour pieds sensibles et pieds diabétiques",
    description: "Suivi préventif des pieds sensibles et diabétiques : soins doux, observation attentive et conseils. Au cabinet à Meise ou à domicile.",
    intro: ["Certaines personnes ont des pieds plus fragiles : diabète, mauvaise circulation, traitements contre le cancer, maladies de la peau ou des nerfs. Une petite blessure peut alors passer inaperçue et mettre plus de temps à guérir.", "Un suivi régulier en pédicure médicale permet d’entretenir les ongles et la peau avec prudence, et de repérer tôt ce qui doit être montré au médecin. Il complète le suivi de votre médecin ; il ne le remplace pas."],
    steps: ["Nous faisons le point sur votre santé, vos traitements et vos chaussures.", "Nous observons attentivement la peau, les ongles et les zones d’appui.", "Les soins des ongles et de la peau sont réalisés avec une prudence particulière, avec des instruments stérilisés.", "Nous vous expliquons comment surveiller vos pieds chaque jour et vous remettons notre guide des pieds à risques."],
    doctor: ["Vous découvrez une plaie, une ampoule ou une fissure, même sans douleur.", "Une zone est rouge, chaude, gonflée, ou change de couleur.", "Vous avez de la fièvre ou vous vous sentez mal.", "En cas de doute, appelez votre médecin sans attendre."],
    faq: [{ q: "À quelle fréquence venir ?", a: "Le rythme dépend de votre situation. Nous en parlons ensemble et avec votre médecin si besoin." }, { q: "Dois-je apporter quelque chose ?", a: "La liste de vos traitements et, si vous en avez, les derniers courriers de votre médecin ou diabétologue." }],
  },
];

export const carePageBySlug = (slug: string) => carePages.find((page) => page.slug === slug);
