export const POLICY_VERSION = "2026-11-07";
export const DAY_MS = 24 * 60 * 60 * 1000;
export const DEPOSIT_CENTS = 2000;
export const LATE_FEE_CENTS = 2500;
export function requiresDeposit(start: number, now: number) {
  return start > now && start - now < DAY_MS;
}
export function canReschedule(start: number, now: number) {
  return start - now >= DAY_MS;
}
export function cancellationTerms(start: number, now: number, depositPaid = 0) {
  const late = start - now < DAY_MS;
  const sameDay =
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(start)) ===
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(now));
  const retainedDeposit = late && sameDay && depositPaid > 0;
  return {
    late,
    feeCents: late && !retainedDeposit ? LATE_FEE_CENTS : 0,
    retainedDepositCents: retainedDeposit ? depositPaid : 0,
    medicalDeadline: late ? now + DAY_MS : null,
  };
}
export const policyArticles = [
  {
    title: "Article 1 — Réservation et modification",
    text: "Le cabinet Ô Cœur du Pied vous reçoit à Meise, avec Peggy ou Lucie, et propose également des soins à domicile. Toute modification ou annulation doit se faire le plus tôt possible. Une modification de date ou d’heure en ligne est possible au moins 24 heures avant le rendez-vous, sous réserve de disponibilités. À moins de 24 heures, contactez le cabinet au 0476 79 43 09.",
  },
  {
    title: "Article 2 — Annulation tardive",
    text: "En cas d’annulation à moins de 24 heures du rendez-vous, des frais forfaitaires de 25 € sont appliqués, sous réserve de l’exception médicale prévue à l’article 4. Une annulation effectuée au moins 24 heures à l’avance ne donne pas lieu à ces frais. Le cabinet communique les modalités de règlement ; aucune somme n’est prélevée automatiquement sur une carte bancaire.",
  },
  {
    title: "Article 3 — Réservation de dernière minute et acompte",
    text: "Pour toute réservation effectuée à moins de 24 heures du rendez-vous, un acompte de 20 € est obligatoire en ligne avant la validation du créneau. Cet acompte est distinct des frais forfaitaires d’annulation tardive de 25 €. En cas de désistement le jour même, l’acompte de 20 € reste acquis au cabinet, sans cumul avec les 25 €, sous réserve de l’exception médicale prévue à l’article 4.",
  },
  {
    title: "Article 4 — Cas de force majeure et justificatif médical",
    text: "Des exceptions pour annulation tardive pourront être accordées exclusivement sur présentation d’un justificatif médical valide. Ce justificatif doit impérativement être transmis par e-mail à l’adresse info.ocdp@gmail.com dans un délai de 24 heures à compter de l’annulation du rendez-vous. Passé ce délai de 24h00, aucun justificatif ne sera pris en compte et la somme forfaitaire de 25 € (ou la perte de l’acompte de 20 €) restera exigible. L’examen du justificatif et l’exonération éventuelle relèvent du cabinet, pas de l’assistant IA. N’envoyez pas de document médical dans la discussion avec l’IA.",
  },
  {
    title: "Article 5 — Contact et règlement des situations particulières",
    text: "Pour toute question sur une réservation, un acompte ou une annulation, contactez Ô Cœur du Pied au 0476 79 43 09 ou à info.ocdp@gmail.com. Ces conditions s’appliquent sous réserve des dispositions légales impératives et des droits des consommateurs. Elles ne limitent pas les recours prévus par la loi.",
  },
];
export const faqItems = [
  {
    question: "Comment prendre rendez-vous ?",
    answer:
      "Sur la page Prendre rendez-vous, choisissez le cabinet ou le domicile, vos motifs de consultation, Peggy ou Lucie, puis une date et une heure disponibles. Complétez vos coordonnées et acceptez le règlement avant de confirmer.",
  },
  {
    question: "Je ne trouve pas le créneau qui me convient. Que faire ?",
    answer:
      "Appelez le 0476 79 43 09 ou posez votre question à l’assistant IA. Seul le cabinet peut proposer une solution particulière ; l’IA ne peut pas garantir un créneau non affiché.",
  },
  {
    question: "Quels soins proposez-vous ?",
    answer:
      "Pédicurie médicale, ongles incarnés, cors, durillons, callosités, mycoses, pieds diabétiques et soins préventifs. La prise en charge est adaptée après observation par la praticienne. Le bilan podologique et posturo-orthopédique à Laeken se réserve exclusivement par téléphone.",
  },
  {
    question: "Combien de temps faut-il prévoir ?",
    answer:
      "Le créneau au cabinet est de 45 minutes. À domicile, le soin de base dure 45 minutes mais au moins 60 minutes sont réservées pour l’intervention et l’organisation du déplacement. Les motifs cochés ne prolongent pas automatiquement le créneau.",
  },
  {
    question: "Où se trouve le cabinet et où vous déplacez-vous ?",
    answer:
      "Le cabinet est situé Eeuwfeestlaan 6, 1860 Meise. Les soins à domicile sont proposés à Bruxelles et dans le Brabant flamand. Merci de préciser les conditions d’accès et de stationnement.",
  },
  {
    question: "Comment modifier ou annuler mon rendez-vous ?",
    answer:
      "Conservez le lien privé affiché après confirmation et utilisez-le pour gérer votre rendez-vous. Vous pouvez changer la date ou l’heure au moins 24 heures à l’avance. Pour un ancien rendez-vous sans lien, ou une modification à moins de 24 heures, appelez le 0476 79 43 09.",
  },
  {
    question: "Quels sont les frais d’annulation ?",
    answer:
      "À moins de 24 heures, les frais forfaitaires sont de 25 €. Pour un rendez-vous de dernière minute pris avec un acompte de 20 €, cet acompte reste acquis en cas de désistement le jour même, sans cumul avec les 25 €. Aucun prélèvement automatique n’est effectué.",
  },
  {
    question: "Quand faut-il payer un acompte ?",
    answer:
      "Un acompte de 20 € est demandé pour une réservation effectuée à moins de 24 heures du rendez-vous. Il est distinct des frais de 25 € d’annulation tardive. Les paiements sont actuellement en mode test : ils ne confirment pas un vrai rendez-vous de dernière minute.",
  },
  {
    question: "Que faire en cas d’urgence médicale ?",
    answer:
      "Pour demander une exonération après une annulation tardive, envoyez un justificatif médical valide à info.ocdp@gmail.com dans les 24 heures suivant l’annulation. Le cabinet examine la demande. En cas de plaie, infection, rougeur importante ou douleur aiguë, consultez rapidement un médecin ; pour une urgence grave, appelez le 112.",
  },
  {
    question: "Comment payer un soin à domicile ?",
    answer:
      "Le paiement du soin s’effectue sur place à la fin du soin, en espèces ou par application mobile / QR code bancaire. Pour connaître le tarif correspondant à vos besoins, contactez le cabinet.",
  },
];
