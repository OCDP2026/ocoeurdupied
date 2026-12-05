import type { Photo } from "./model";

export type Finding = { items: string[]; localisation: string[]; details: string; photos: Photo[] };
export type FootEvaluation = {
  peau: string; coloration: string; forme: string; empreinte: string; appuis: string;
  constats: Record<string, Finding>;
};
export const emptyFoot = (): FootEvaluation => ({ peau: "", coloration: "", forme: "", empreinte: "", appuis: "", constats: {} });
export const emptyFinding = (): Finding => ({ items: [], localisation: [], details: "", photos: [] });
export const PRACTITIONERS = [
  { name: "Peggy", color: "jaune", className: "bg-practitioner-peggy" },
  { name: "Lucie", color: "mauve", className: "bg-practitioner-lucie" },
  { name: "Sophie", color: "bleu", className: "bg-practitioner-sophie" },
] as const;
export const LOCATIONS = ["01 — Hallux", "02 — Deuxième orteil", "03 — Troisième orteil", "04 — Quatrième orteil", "05 — Cinquième orteil", "Avant-pied plantaire", "Plante / médio-pied", "Talon", "Face dorsale", "Bord médial", "Bord latéral", "Cheville", "Interdigital"];
export const TOE_LOCATIONS = LOCATIONS.slice(0, 5);
export const CARE_PHOTO_SLOTS_PER_FOOT = 6;
export const CARE_PHOTO_LIMIT = CARE_PHOTO_SLOTS_PER_FOOT * 2;
export function needsFindingLocalisation(id: string, items: readonly string[]) {
  return (id === 'lesions' || id === 'ongles') && items.some(item => item !== 'Sans particularité');
}
export function needsClawLocalisation(items: string[]) { return items.some(item => item.startsWith('Griffe')); }
export function clawLocalisationError(visits: { pieds: { gauche: FootEvaluation; droit: FootEvaluation } }[]) {
  for (const visit of visits) for (const side of ['gauche', 'droit'] as const) {
    const finding = visit.pieds?.[side]?.constats?.['orteils'];
    if (finding && needsClawLocalisation(finding.items) && !finding.localisation.some(x => TOE_LOCATIONS.includes(x))) return `Veuillez localiser la griffe du pied ${side} : choisissez l’orteil concerné.`;
  }
  return null;
}
export const GROUPS = [
  { id: "lesions", section: "Dermatologie — Peau & ongles", label: "Plaies & traumatismes", region: "peau", options: ["Plaie", "Ulcération", "Traumatisme", "Fissure", "Hyperkératose / Cor", "Autre"] },
  { id: "ongles", section: "Dermatologie — Peau & ongles", label: "Bilan unguéal", region: "ongles", options: ["Sans particularité", "Ongle incarné", "Mycose / Onychomycose", "Ongle épaissi / Onychogryphose", "Décollement / Onycholyse", "Hématome sous-unguéal", "Ongle cassé / Fissuré", "Inflammation du pourtour / Paronychie", "Autre"] },
  { id: "orteils", section: "Anatomie", label: "Type d’orteil", region: "orteils", options: ["Griffe totale", "Griffe proximale", "Griffe distale", "Orteil en marteau", "Autre"] },
  { id: "avantPied", section: "Pathologies morphologiques", label: "Avant-pied", region: "avant-pied", options: ["Hallux valgus", "Hallux rigidus", "Métatarsalgies", "Névrome de Morton", "Quintus varus / Bunionette", "Lésions des sésamoïdes", "Autre"] },
  { id: "medioPied", section: "Pathologies morphologiques", label: "Médio-pied", region: "médio-pied", options: ["Pied plat", "Lésions de Lisfranc", "Autre"] },
  { id: "arrierePied", section: "Pathologies morphologiques", label: "Arrière-pied", region: "arrière-pied", options: ["Haglund", "Fasciite plantaire", "Tendinopathie d’Achille", "Épine calcanéenne", "Autre"] },
  { id: "cheville", section: "Pathologies morphologiques", label: "Cheville", region: "cheville", options: ["Entorse de cheville", "Instabilité de cheville", "Conflit articulaire", "Arthrose de cheville", "Autre"] },
] as const;
export const DEFINITIONS: Record<string, string> = {
  "Plaie": "Rupture de la continuité de la peau, dont la profondeur et l’état des tissus sont à préciser.",
  "Ulcération": "Perte de substance de la peau, parfois profonde, nécessitant un bilan de la cicatrisation et du contexte vasculaire.",
  "Traumatisme": "Atteinte des tissus provoquée par un choc, une compression ou une blessure.",
  "Fissure": "Fente de la peau, souvent associée à une peau sèche ou épaissie.",
  "Hyperkératose / Cor": "Épaississement de la couche superficielle de la peau ; un cor est une zone localisée avec un noyau dur.",
  "Griffe totale": "Extension de l’articulation à la base de l’orteil et flexion des deux articulations interphalangiennes.",
  "Griffe proximale": "Déformation dominée par la flexion de l’articulation interphalangienne proximale.",
  "Griffe distale": "Déformation dominée par la flexion de l’articulation interphalangienne distale.",
  "Orteil en marteau": "Flexion de l’articulation interphalangienne proximale, avec une extrémité de l’orteil généralement étendue.",
  "Hallux valgus": "Déviation du gros orteil vers les autres orteils, associée à une saillie médiale de la tête du premier métatarsien.",
  "Hallux rigidus": "Limitation douloureuse de la mobilité du gros orteil, souvent liée à l’arthrose de son articulation de base.",
  "Métatarsalgies": "Douleurs situées sous les têtes métatarsiennes, à l’avant du pied.",
  "Névrome de Morton": "Épaississement et irritation d’un nerf interdigital, souvent entre les troisième et quatrième métatarsiens.",
  "Quintus varus / Bunionette": "Déformation du cinquième rayon avec saillie latérale de la tête du cinquième métatarsien.",
  "Lésions des sésamoïdes": "Atteintes des petits os situés sous la tête du premier métatarsien, pouvant provoquer une douleur sous le gros orteil.",
  "Pied plat": "Abaissement de la voûte plantaire médiale, avec augmentation possible de la surface d’appui.",
  "Lésions de Lisfranc": "Atteintes des articulations et ligaments entre les os du tarse et les métatarsiens, au médio-pied.",
  "Haglund": "Proéminence osseuse à l’arrière et en haut du calcanéum, pouvant irriter les tissus au contact de la chaussure.",
  "Fasciite plantaire": "Atteinte douloureuse du fascia plantaire, souvent près de son insertion sous le talon.",
  "Tendinopathie d’Achille": "Atteinte du tendon d’Achille entraînant douleur et parfois épaississement, à son insertion ou sur son trajet.",
  "Épine calcanéenne": "Excroissance osseuse du calcanéum ; sa présence ne signifie pas nécessairement qu’elle cause la douleur.",
  "Entorse de cheville": "Lésion des ligaments de la cheville après une torsion, de gravité variable.",
  "Instabilité de cheville": "Sensation de dérobement ou contrôle insuffisant de la cheville, parfois après des entorses répétées.",
  "Conflit articulaire": "Coincement douloureux de tissus ou contact osseux anormal lors de certains mouvements de cheville.",
  "Arthrose de cheville": "Dégradation du cartilage articulaire de la cheville, pouvant entraîner douleur et raideur.",
  "Taligrade": "Appui principalement sur le talon.", "Plantigrade": "Appui sur la plante du pied.", "Digigrade": "Appui principalement sur les orteils ou l’avant-pied.",
};