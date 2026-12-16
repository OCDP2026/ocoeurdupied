import imgCabinet from "@/assets/soin-cabinet.webp";
import imgDomicile from "@/assets/soin-domicile.webp";
import imgOngle from "@/assets/soin-ongle.webp";
import imgDiabetique from "@/assets/soin-diabetique.webp";
import imgCutane from "@/assets/soin-cutane.webp";
import imgBilan from "@/assets/bilan-podologique.webp";
import imgOrthonyxie from "@/assets/soin-orthonyxie.webp";
import imgPansement from "@/assets/soin-pansement.webp";
import imgSportif from "@/assets/soin-sportif.webp";
import imgEnfant from "@/assets/soin-enfant.webp";
import feetGuide from "@/assets/guide-pieds-a-risques.pdf.asset.json";

export const careItems = [
  { title: "Pédicure médicale spécialisée", summary: "Une attention particulière portée à la peau et aux ongles, pour prendre soin de la santé de vos pieds.", detail: "Un soin de pédicurie médicale commence par l’écoute de vos besoins et l’observation de vos pieds. La prise en charge est adaptée à leur état, avec une attention portée aux ongles, à la peau et aux zones d’inconfort. Les possibilités de soins sont discutées lors du rendez-vous." },
  { title: "Soins spécialisés", summary: "Une prise en charge adaptée aux besoins spécifiques de vos pieds et à votre situation personnelle.", detail: "Chaque pied et chaque situation sont différents. Un échange préalable permet de préciser votre demande, vos antécédents utiles au soin et les précautions nécessaires. Si votre situation nécessite un avis médical, une orientation vers un professionnel de santé peut être indiquée." },
  { title: "Prévention & conseils", summary: "Des conseils personnalisés pour préserver le confort de vos pieds et en prendre soin au quotidien.", detail: "L’attention portée à vos pieds se poursuit entre les rendez-vous. L’hygiène quotidienne, le choix de chaussures adaptées et l’observation régulière de la peau et des ongles participent à leur confort. Les conseils donnés sont adaptés à vos habitudes et aux besoins observés lors du soin." },
];

export const practiceIntro = [
  "Nous sommes des pédicures médicales spécialisées diplômées. Au cabinet de Meise ou à votre domicile, nous commençons par vous écouter : ce qui vous gêne, vos traitements et vos habitudes de chaussage. Nous examinons ensuite vos pieds et adaptons le soin. Nous suivons des formations continues et appliquons des protocoles d’hygiène et de stérilisation stricts. Si un autre avis est nécessaire, nous vous orientons vers un médecin ou un professionnel de santé adapté à votre situation.",
];

export const commitment = "Un ongle douloureux, des peaux dures ou un soin d’entretien : nous prenons le temps d’examiner vos pieds et de vous expliquer ce que nous pouvons faire.";

export const careCoverage = "Au cabinet à Meise et à domicile, à Bruxelles et dans le Brabant flamand.";

export const teamPresentation = "Ô Cœur du Pied, c’est avant tout une équipe : Peggy et Lucie, deux pédicures médicales spécialisées diplômées qui unissent leurs compétences au service de la santé de vos pieds.";

export const teamDynamicText = "À chaque rendez-vous, nous examinons vos pieds, expliquons le soin et faisons le point sur les conseils à suivre chez vous.";

export const teamPillars = [
  { title: "Rigueur", text: "Des protocoles d’hygiène et de stérilisation stricts, observés lors de chaque séance." },
  { title: "Écoute", text: "Chaque situation est écoutée et comprise avant d’être soignée." },
  { title: "Suivi", text: "La prise en charge s’ajuste dans la durée, de rendez-vous en rendez-vous." },
  { title: "Professionnalisme", text: "Une intervention sur-mesure, au cabinet comme à domicile." },
];

export const teamQuote = "Prendre soin de vos pieds, c’est d’abord prendre le temps de vous écouter.";

export const teamMembers = [
  { name: "Peggy" },
  { name: "Lucie" },
];

export const serviceModes = [
  { title: "Au cabinet", text: "Un espace de soin dédié, dans le respect strict des protocoles d’hygiène et de stérilisation." },
  { title: "À domicile", text: "Nous venons chez vous à Bruxelles et dans le Brabant flamand, avec le matériel nécessaire au soin." },
];

export const expertiseItems = [
  { title: "Soins de pédicurie médicale avancée", text: "Traitement minutieux des affections cutanées et unguéales : ongles incarnés, cors, durillons, callosités et prise en charge des mycoses." },
  { title: "Expertise pieds sensibles & à risques", text: "Suivi préventif et curatif rigoureux, particulièrement adapté aux patients diabétiques ou nécessitant une attention accrue." },
  { title: "Soins réparateurs & techniques de correction", text: "Protocoles ciblés pour soulager la douleur, corriger la courbure unguéale et favoriser la régénération cutanée." },
  { title: "Confort à domicile", text: "Des soins chez vous lorsque vos déplacements sont difficiles, avec le même matériel qu’au cabinet." },
];

export const specializations = ["Enfant et adulte", "Ongles incarnés", "Pied diabétique", "Orthonyxie", "Orthoplastie", "Pied du sportif", "Pied gériatrique"];

export const specializationDetails = [
  { name: "Enfant et adulte", text: "Des soins adaptés à chaque âge : ongles fragiles de l’enfant, pieds sollicités par le sport ou le travail à l’âge adulte. Le geste et les conseils s’ajustent à votre situation." },
  { name: "Ongles incarnés", text: "Prise en charge de l’ongle incarné douloureux ou enflammé : dégagement minutieux des sillons, fraisage adapté, pansement si nécessaire, et conseils pour prévenir les récidives." },
  { name: "Pied diabétique", text: "Dépistage et suivi des pieds à risque : évaluation de la sensibilité et de la circulation, soins préventifs rigoureux et éducation thérapeutique pour préserver votre autonomie." },
  { name: "Orthonyxie", text: "Pose et suivi d’un dispositif correcteur qui modifie progressivement la courbure de l’ongle, afin de contrôler les récidives d’ongles incarnés. Réalisé sur indication préalable de la praticienne." },
  { name: "Orthoplastie", text: "Protection en silicone réalisée sur mesure pour limiter les frottements et les pressions sur les orteils, après évaluation de vos besoins." },
  { name: "Pied du sportif", text: "Soins ciblés pour le pied soumis à l’effort : cors, durillons, ongles abîmés ou épaissis, ampoules. Un entretien régulier qui participe à votre confort et à votre pratique." },
  { name: "Pied gériatrique", text: "Un entretien attentif des pieds fragiles liés à l’âge : ongles épais, peau sèche, zones de pression. Prévention des plaies, au cabinet ou à domicile." },
  { name: "Patient oncologique", text: "Certains traitements (chimiothérapie, thérapies ciblées) fragilisent la peau et les ongles : sécheresse, crevasses, ongles cassants ou douloureux. Une prise en charge douce et adaptée aide à prévenir les complications et à préserver votre confort, en lien avec votre équipe soignante." },
  { name: "Mycoses", text: "Information et entretien adaptés pour les affections dues aux champignons de la peau ou des ongles, en complément d’un diagnostic et d’un traitement appropriés." },
  { name: "Crevasses", text: "Soins doux des fissures superficielles et conseils d’hydratation pour préserver le confort des talons." },
];

export const sessionSteps = [
  { title: "Anamnèse & bilan personnalisé", text: "À la première visite, nous faisons le point sur votre santé, vos traitements et vos chaussures, puis examinons vos pieds avant de commencer le soin." },
  { title: "Soin des ongles", text: "Taille précautionneuse, amincissement délicat des ongles épaissis et nettoyage doux des sillons pour prévenir durablement l’apparition d’ongles incarnés." },
  { title: "Soin cutané doux", text: "Atténuation douce des zones de frottement et callosités, prise en charge apaisante des durillons et retrait indolore des cors simples." },
  { title: "Moment de finition", text: "Application d’une crème hydratante et conseils d’entretien pour la maison." },
];

export const techniques = [
  { title: "Soin de pédicurie médicale spécialisée — au cabinet", duration: "45 min", image: imgCabinet, text: "Au cabinet, nous examinons vos pieds et faisons le point sur votre santé avant de soigner les ongles et la peau. Nous utilisons des instruments stérilisés. La séance se termine par une hydratation et des conseils pour les jours suivants." },
  { title: "Soin de pédicurie médicale spécialisée — à domicile", duration: "1 h", image: imgDomicile, text: "Nous apportons à votre domicile le matériel nécessaire pour soigner vos ongles et votre peau. Les règles d’hygiène et de stérilisation sont les mêmes qu’au cabinet.", details: ["Anamnèse et bilan personnalisé : évaluation attentive de votre santé podologique dès la première visite afin de construire un plan de soin adapté.", "Soin des ongles : coupe adaptée, amincissement des ongles épais et dégagement minutieux des sillons unguéaux.", "Soin cutané doux : atténuation des zones de callosités et traitement doux des durillons et cors simples.", "Moment de finition : hydratation complète de la peau et conseils préventifs.", "Le paiement s’effectue à la fin du soin, sur place, en espèces ou par application mobile / QR code bancaire. Merci d’indiquer les modalités d’accès ou de stationnement particulières lors de votre prise de rendez-vous et de nous informer au préalable de toute difficulté de stationnement dans votre rue. Les éventuels frais de parking restent à votre charge et ne sont pas inclus dans le tarif de la prise en charge."] },
  { title: "Soin complémentaire : prise en charge spécialisée de l’ongle incarné", duration: "15 min en plus du soin de base", image: imgOngle, text: "L’ongle incarné survient lorsque le bord de l’ongle pénètre dans la peau environnante, provoquant douleur, rougeur et parfois infection. Ce module ciblé intervient en présence d’un ongle incarné douloureux ou sensible. Il permet de dégager délicatement le sillon unguéal et de libérer la pression exercée par l’ongle pour apporter un soulagement immédiat et prévenir les récidives." },
  { image: imgCutane, title: "Soin complémentaire : traitement des affections cutanées complexes (cors multiples, verrues & crevasses)", duration: "15 min en plus du soin de base", text: "Destiné aux pieds nécessitant une attention renforcée face aux affections cutanées courantes. Selon vos besoins, plusieurs techniques complémentaires sont appliquées.", details: ["Cors et durillons multiples : épaississements ciblés de la peau (hyperkératose) dus à des frottements ou pressions répétées. Retrait ciblé et indolore des zones de corne accumulée pour restaurer le confort de marche. Un pansement de protection et de décharge sur mesure peut être appliqué si nécessaire pour préserver la zone traitée.", "Accompagnement des verrues : les verrues plantaires sont des lésions cutanées bénignes mais parfois douloureuses provoquées par un virus (HPV). Désépaississement très doux de la couche superficielle pour libérer la pression et soulager la douleur, complété par une protection adaptée avant la prise en charge médicale dermatologique. Pour trouver un dermatologue à Bruxelles ou dans le Brabant flamand : https://www.doctoranytime.be/s/dermatologue/bruxelles", "Soin approfondi des crevasses : petites fissures de la peau, le plus souvent localisées aux talons et causées par une sécheresse cutanée intense. Un travail minutieux d’amollissement et d’élimination des fissures superficielles est réalisé pour favoriser une cicatrisation et redonner toute sa souplesse à la peau.", "Ce soin se termine par l’application d’un pansement apaisant ou protecteur adapté à la sensibilité de votre pied."] },
  { title: "Soin complémentaire : dépistage & protocole pied à risques (patient diabétique)", duration: "15 min en plus du soin de base", image: imgDiabetique, text: "Le pied diabétique nécessite une vigilance particulière en raison des risques de neuropathie (perte de sensibilité) et d’artériopathie qui ralentissent la cicatrisation. Ce protocole préventif inclut un contrôle rigoureux de la sensibilité cutanée, des soins adaptés aux zones fragiles et des conseils d’éducation thérapeutique ciblés : « Prendre soin de ses pieds au quotidien : le guide pratique pour préserver votre autonomie », un guide à télécharger et imprimer.", links: [{ label: "Télécharger le guide des pieds à risques (PDF)", href: feetGuide.url }, { label: "Consulter l’Association du Diabète", href: "https://www.diabete.be/#gsc.tab=0" }] },
  { image: imgBilan, title: "Soin complémentaire : bilan podologique & posturo-orthopédique", duration: "Sur rendez-vous spécifique, uniquement par téléphone", text: "Réalisé avec des médecins et orthopédistes-bandagistes qualifiés. Ce bilan sur mesure a lieu exclusivement au cabinet de Laeken afin d’analyser votre posture et de vous proposer des solutions orthopédiques adaptées à votre mobilité. Ce bilan est réalisé avec So Mobility Ortho à Laeken (https://www.somobilityortho.be/). Pour organiser ce rendez-vous, appelez-nous au 0476 79 43 09." },
  { image: imgOrthonyxie, title: "Soin complémentaire : protocole correcteur & suivi unguéal (orthonyxie)", duration: "20 min en plus du soin de base", text: "L’orthonyxie est une technique podologique visant à corriger la courbure anormale de l’ongle à l’aide d’un dispositif correcteur sur mesure. Pose indolore et suivi d’une prothèse unguéale pour corriger progressivement la courbure excessive de l’ongle et limiter les récidives des ongles incarnés." },
  { image: imgPansement, title: "Soin complémentaire : pose de pansements protecteurs & apaisants", duration: "10 min en plus du soin de base", text: "Réalisation et application de pansements techniques (humides occlusifs ou de décharge). Recommandé après le soin d’une lésion ou d’une zone sensible afin d’assurer une protection stérile, de hâter la cicatrisation et de réduire les pressions douloureuses lors de la marche." },
  { image: imgSportif, title: "Soin complémentaire : prise en charge du pied du sportif", duration: "15 min en plus du soin de base", text: "Les contraintes mécaniques répétées liées à la pratique sportive sollicitent intensément les pieds. Ce soin spécifique est dédié à la prévention et au traitement des affections cutanées et unguéales du sportif : prévention des frottements et échauffements, traitement des phlyctènes (ampoules de friction), soins des hématomes sous-unguéaux (ongles noirs) et conseils adaptés à votre pratique sportive." },
  { image: imgEnfant, title: "Soin complémentaire : prise en charge du pied de l’enfant (pédiatrie)", duration: "15 min en plus du soin de base", text: "Le pied de l’enfant est en pleine croissance et nécessite une attention particulièrement douce et rassurante. Ce soin propose une prise en charge adaptée des petites affections unguéales, un suivi attentif des appuis et de la croissance, ainsi que des conseils ludiques d’hygiène et de chaussage." },
];

export const techniqueNote = "Si vous ne trouvez pas de disponibilité immédiate en ligne, contactez-nous au 0476 79 43 09.";

export const homeVisitNote = "À domicile, le paiement s’effectue à la fin du soin, sur place, en espèces ou par application mobile / QR code bancaire. Merci d’indiquer les modalités d’accès ou de stationnement particulières lors de votre prise de rendez-vous et de nous informer au préalable de toute difficulté de stationnement dans votre rue. Les éventuels frais de parking restent à votre charge.";

export const SHARE_IMAGE = "https://ocoeurdupied.be/og-image.jpg";

export const SITE_URL = "https://ocoeurdupied.be";
/** Horaires du cabinet, identiques à la fiche Google (vérifiés le 16/12/2026). */
export const CABINET_HOURS = [
  { days: "Lundi, mardi, mercredi, vendredi, samedi", hours: "9 h – 18 h", schema: ["Monday", "Tuesday", "Wednesday", "Friday", "Saturday"], opens: "09:00", closes: "18:00" },
  { days: "Jeudi", hours: "10 h – 20 h", schema: ["Thursday"], opens: "10:00", closes: "20:00" },
  { days: "Dimanche", hours: "fermé", schema: [] as string[], opens: "", closes: "" },
] as const;
export const CABINET_HOURS_TEXT = "lun., mar., mer., ven. et sam. 9 h – 18 h · jeu. 10 h – 20 h · dim. fermé";

export const CABINET = { name: "Ô Cœur du Pied", street: "Eeuwfeestlaan 6", postalCode: "1860", city: "Meise", phone: "0476 79 43 09", phoneHref: "tel:+32476794309", email: "info.ocdp@gmail.com", vat: "BE0761576494", editor: "S. Lincz", googleUrl: "https://share.google/wqZiQa7VoYQXDxTXB", googleReviewUrl: "https://search.google.com/local/writereview?placeid=ChIJvwLRWqTpw0cR2A0Ag6fvjb8&hl=fr" };

export function pageMeta(title: string, description: string, image?: string, path?: string, noindex = false) {
  const url = path ? `${SITE_URL}${path}` : undefined;
  return { links: url ? [{ rel: "canonical", href: url }] : [], meta: [...(url ? [{ property: "og:url", content: url }] : []), ...(noindex ? [{ name: "robots", content: "noindex, nofollow" }] : []), ...(image ? [{ property: "og:image", content: image }, { name: "twitter:image", content: image }] : []), { title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] };
}

export const PRIVACY_NOTICE = "Vos coordonnées peuvent être partagées avec les autres praticiennes de l’équipe pour organiser les tournées et les remplacements. Vos informations de santé ne le sont qu’avec votre accord. La responsable du cabinet peut consulter votre dossier pour assurer la continuité et la qualité de vos soins.";

export const MUTUELLE_NOTE = "Si vous êtes diabétique, renseignez-vous auprès de votre mutuelle sur la prise en charge des soins de pieds dans le cadre de votre suivi du diabète.";
