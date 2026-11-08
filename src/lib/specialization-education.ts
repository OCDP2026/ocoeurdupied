/** General patient information; never a diagnosis or individualized treatment. */
export const specializationEducation: Record<string, { definition: string; signs: string; watch: string; care: string }> = {
  "Enfant et adulte": {
    definition: "Les besoins des pieds évoluent avec l’âge, la croissance, les chaussures et les activités. Ongles, peau et appuis peuvent devenir sources d’inconfort.",
    signs: "Douleur à la marche, frottements, rougeurs, ongles épaissis ou gêne dans les chaussures. Chez l’enfant, une boiterie ou un refus de marcher mérite un avis médical.",
    watch: "Une douleur persistante, une plaie ou un changement soudain ne doivent pas être banalisés. Ne coupez pas les coins des ongles en profondeur.",
    care: "Des soins adaptés à l’âge et des conseils de chaussage peuvent améliorer le confort. Un problème d’appui ou de croissance nécessite, si indiqué, une orientation médicale.",
  },
  "Ongles incarnés": {
    definition: "Un ongle est incarné lorsque son bord pénètre ou comprime la peau qui l’entoure, souvent au niveau du gros orteil.",
    signs: "Le bord de l’ongle devient douloureux, rouge ou gonflé, surtout dans les chaussures. Un écoulement peut signaler une infection.",
    watch: "En cas de pus, de rougeur qui s’étend, de fièvre ou de douleur importante, consultez un médecin. Si vous êtes diabétique, demandez rapidement un avis, même pour une petite lésion.",
    care: "La pédicurie médicale peut réduire la pression par un soin adapté et conseiller une coupe droite et un chaussage non compressif. Une infection ou un cas complexe relève du médecin ; ne creusez pas vous-même le sillon.",
  },
  "Pied diabétique": {
    definition: "Le diabète peut diminuer la sensibilité et perturber la circulation des pieds. Une blessure peut ainsi passer inaperçue et cicatriser plus difficilement.",
    signs: "Engourdissement, fourmillements, peau sèche, callosités ou changements de couleur. L’absence de douleur ne garantit pas l’absence de lésion.",
    watch: "Inspectez vos pieds chaque jour. Toute plaie, rougeur, chaleur inhabituelle ou gonflement nécessite rapidement un avis médical ; un pied soudain chaud et gonflé doit être évalué sans attendre.",
    care: "Le suivi préventif comprend des soins doux, l’observation des zones à risque et des conseils personnalisés, en lien avec votre équipe médicale. Évitez de marcher pieds nus et n’utilisez ni lame ni produit coricide.",
  },
  "Orthonyxie": {
    definition: "L’orthonyxie est une technique qui utilise un dispositif posé sur l’ongle pour guider progressivement sa courbure et réduire la pression sur les bords.",
    signs: "Elle peut être envisagée pour un ongle très courbé ou des épisodes répétés d’ongle incarné, après évaluation par la praticienne.",
    watch: "Une inflammation, une infection ou un ongle fragilisé peut nécessiter un autre traitement. Signalez toute douleur, rougeur ou tout décollement du dispositif.",
    care: "Le dispositif est adapté à votre ongle et suivi régulièrement. Il ne remplace pas un avis médical en cas d’infection ; ne tentez pas de le régler ou de le recoller vous-même.",
  },
  "Orthoplastie": {
    definition: "L’orthoplastie est une orthèse en silicone réalisée sur mesure pour protéger un orteil ou limiter certaines pressions et certains frottements. Elle se distingue de l’orthonyxie, qui agit sur l’ongle.",
    signs: "Elle peut être proposée pour des frottements entre les orteils, certains cors récurrents ou une déformation souple des orteils.",
    watch: "Le dispositif ne doit pas provoquer de douleur ni de rougeur persistante. Une plaie, un trouble circulatoire ou un diabète demande des précautions particulières.",
    care: "Après examen, la praticienne vérifie l’indication, ajuste la protection et explique son entretien et sa durée de port. Un contrôle permet d’adapter le dispositif si nécessaire.",
  },
  "Pied du sportif": {
    definition: "Les efforts répétés, la transpiration et les frottements peuvent fragiliser la peau et les ongles pendant votre pratique sportive.",
    signs: "Phlyctènes (ampoules de friction), cors, callosités ou ongle noir après un choc. Une douleur persistante peut aussi avoir une autre cause.",
    watch: "Ne percez pas un ongle noir ni une ampoule vous-même. Une douleur intense après un traumatisme, une difficulté d’appui ou une infection justifie un avis médical.",
    care: "Les soins ciblés, les protections et un chaussage adapté contribuent au confort. La praticienne vous conseille sur la prévention des frottements et vous oriente si une blessure nécessite une évaluation médicale.",
  },
  "Pied gériatrique": {
    definition: "Avec l’âge, la peau peut devenir plus fragile, les ongles s’épaissir et la mobilité rendre les soins quotidiens difficiles.",
    signs: "Peau sèche, callosités, ongles difficiles à couper, zones douloureuses ou difficultés à se chausser.",
    watch: "Une plaie, un changement de couleur, un pied froid ou une douleur nouvelle nécessite un avis médical. Évitez les instruments coupants et les produits corrosifs.",
    care: "Un entretien régulier, doux et adapté aide à préserver le confort. Les conseils portent sur l’hydratation, le chaussage et la surveillance quotidienne, au cabinet ou à domicile.",
  },
  "Patient oncologique": {
    definition: "Certains traitements contre le cancer peuvent fragiliser les ongles et la peau ou provoquer un syndrome main-pied : rougeurs, brûlures et sensibilité des paumes et des plantes.",
    signs: "Sécheresse, crevasses, ongles cassants ou décollés, rougeurs et douleurs lors de la marche. Ces signes doivent être signalés à votre équipe soignante.",
    watch: "En cas de fièvre, d’écoulement, de plaie ou de douleur importante, contactez rapidement votre équipe d’oncologie. Ne modifiez jamais votre traitement sans son avis.",
    care: "Des soins non agressifs et des conseils de protection peuvent être proposés en accord avec l’équipe soignante, selon votre traitement et vos précautions médicales. Informez la praticienne de vos traitements avant le rendez-vous.",
  },
  "Mycoses": {
    definition: "Une mycose est une infection due à des champignons, qui peut toucher la peau du pied ou les ongles.",
    signs: "Entre les orteils : démangeaisons, peau qui pèle ou se fissure. Sur l’ongle : épaississement, coloration jaunâtre ou friabilité. D’autres affections peuvent donner le même aspect.",
    watch: "Un diagnostic médical peut être nécessaire avant un traitement. Consultez rapidement en cas de plaie, de rougeur qui s’étend ou de diabète.",
    care: "La pédicurie peut entretenir l’ongle et diminuer son épaisseur. Un traitement antifongique adapté relève du médecin ou du pharmacien. Séchez les espaces entre les orteils et ne partagez pas vos instruments de soin.",
  },
  "Crevasses": {
    definition: "Les crevasses sont des fissures de la peau, souvent aux talons, favorisées par la sécheresse et les pressions répétées.",
    signs: "Peau épaissie et sèche, petites fentes visibles, parfois douleur à l’appui ou saignement si la fissure est profonde.",
    watch: "Une fissure profonde, qui saigne, s’infecte ou ne cicatrise pas demande un avis médical, particulièrement en cas de diabète ou de mauvaise circulation.",
    care: "Une hydratation adaptée et un soin doux des callosités peuvent aider à limiter les fissures superficielles. Ne retirez pas la corne avec une lame ; une plaie ouverte nécessite une prise en charge adaptée.",
  },
};