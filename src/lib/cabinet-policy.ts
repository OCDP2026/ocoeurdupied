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
export type PolicyPart = string | { href: string; label: string };
export const policyArticles: { title: string; parts: PolicyPart[] }[] = [
  {
    title: "Article 1 — Réservation et modification",
    parts: [
      "Le cabinet Ô Cœur du Pied vous reçoit à Meise et propose également des soins à domicile. Toute modification ou annulation doit se faire le plus tôt possible. Une modification de date ou d’heure en ligne est possible au moins 24 heures avant le rendez-vous, sous réserve de disponibilités. À moins de 24 heures, contactez le cabinet au 0476 79 43 09.",
    ],
  },
  {
    title: "Article 2 — Annulation tardive",
    parts: [
      "En cas d’annulation à moins de 24 heures du rendez-vous, des frais forfaitaires de 25 € sont appliqués, sous réserve de l’exception médicale prévue à l’article 4. Une annulation effectuée au moins 24 heures à l’avance ne donne pas lieu à ces frais. Concrètement : aucune carte bancaire n’est enregistrée lors d’une réservation classique, donc aucune somme n’est prélevée automatiquement. Les 25 € restent dus et se règlent par virement ou lors de votre prochaine visite ; le cabinet vous communique les modalités. Pour une réservation de dernière minute avec acompte (article 3), le règlement est déjà effectué : l’acompte de 20 € reste acquis en cas de désistement le jour même, sans cumul avec les 25 €.",
    ],
  },
  {
    title: "Article 3 — Réservation de dernière minute et acompte",
    parts: [
      "Pour toute réservation effectuée à moins de 24 heures du rendez-vous, un acompte de 20 € est obligatoire. Concrètement : après avoir choisi votre créneau et complété vos coordonnées, vous êtes dirigé vers un formulaire de paiement en ligne sécurisé pour régler les 20 € ; le rendez-vous n’est confirmé qu’après ce paiement. Cet acompte est distinct des frais forfaitaires d’annulation tardive de 25 €. En cas de désistement le jour même, l’acompte de 20 € reste acquis au cabinet, sans cumul avec les 25 €, sous réserve de l’exception médicale prévue à l’article 4. Les paiements en ligne sont actuellement en mode test : aucun montant réel n’est encore encaissé.",
    ],
  },
  {
    title: "Article 4 — Cas de force majeure et justificatif médical",
    parts: [
      "Des exceptions pour annulation tardive pourront être accordées sur présentation d’un justificatif médical valide, c’est-à-dire un document établi par un médecin (certificat, attestation ou ordonnance) mentionnant votre nom, la date et l’impossibilité de vous présenter. Ce justificatif doit impérativement être transmis par écrit — par e-mail à info.ocdp@gmail.com ou par SMS au 0476 79 43 09 — dans un délai de 24 heures. Le délai court à partir de l’envoi de votre message d’annulation écrit (e-mail ou SMS), qui en atteste la date et l’heure. Un appel téléphonique ne suffit pas comme preuve : seuls les messages écrits adressés au 0476 79 43 09 ou à info.ocdp@gmail.com sont pris en compte. Passé ce délai de 24 heures, aucun justificatif ne sera pris en compte et la somme forfaitaire de 25 € (ou la perte de l’acompte de 20 €) restera exigible. L’examen du justificatif et l’exonération éventuelle relèvent du cabinet, pas de l’assistant IA. N’envoyez pas de document médical dans la discussion avec l’IA.",
    ],
  },
  {
    title: "Article 5 — Contact et règlement des situations particulières",
    parts: [
      "Pour toute question sur une réservation, un acompte ou une annulation, contactez Ô Cœur du Pied au 0476 79 43 09 ou à info.ocdp@gmail.com. Ces conditions s’appliquent sous réserve des ",
      {
        href: "https://economie.fgov.be/fr/themes/protection-des-consommateurs",
        label: "dispositions légales impératives et des droits des consommateurs",
      },
      " (Service public fédéral Économie). Elles ne limitent pas les recours prévus par la loi ; en cas de litige, vous pouvez notamment saisir le ",
      { href: "https://mediationconsommateur.be/fr", label: "Service de médiation pour le consommateur" },
      ".",
    ],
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
      "À moins de 24 heures, les frais forfaitaires sont de 25 €. Pour un rendez-vous de dernière minute pris avec un acompte de 20 €, cet acompte reste acquis en cas de désistement le jour même, sans cumul avec les 25 €. « Aucun prélèvement automatique » signifie simplement que rien n’est débité de votre carte sans action de votre part : le montant reste dû et se règle par virement ou lors de votre prochaine visite, selon les modalités communiquées par le cabinet.",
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
    question: "Les soins sont-ils remboursés par la mutuelle ?",
    answer:
      "Si vous êtes diabétique, renseignez-vous auprès de votre mutuelle sur la prise en charge des soins de pieds dans le cadre de votre suivi du diabète.",
  },
  {
    question: "Comment payer un soin à domicile ?",
    answer:
      "Le paiement du soin s’effectue sur place à la fin du soin, en espèces ou par application mobile / QR code bancaire. Pour connaître le tarif correspondant à vos besoins, contactez le cabinet.",
  },
];
