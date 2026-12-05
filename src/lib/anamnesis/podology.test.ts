import { expect, it } from 'vitest';
import { newVisit } from './model';
import { CARE_PHOTO_LIMIT, CARE_PHOTO_SLOTS_PER_FOOT, clawLocalisationError, emptyFinding, needsClawLocalisation, needsFindingLocalisation } from './podology';
it.each(['Griffe totale', 'Griffe proximale', 'Griffe distale'])('exige un orteil pour %s', item => {
  expect(needsClawLocalisation([item])).toBe(true);
  const visit = newVisit();
  const finding = { ...emptyFinding(), items: [item] };
  visit.pieds.gauche.constats['orteils'] = finding;
  expect(clawLocalisationError([visit])).not.toBeNull();
  finding.localisation = ['Talon'];
  expect(clawLocalisationError([visit])).not.toBeNull();
  finding.localisation = ['02 — Deuxième orteil'];
  expect(clawLocalisationError([visit])).toBeNull();
});
it('ne rend pas la localisation obligatoire pour un bilan vide', () => {
  expect(clawLocalisationError([newVisit()])).toBeNull();
});
it('autorise six photos par pied avant et six par pied après', () => {
  expect(CARE_PHOTO_SLOTS_PER_FOOT).toBe(6);
  expect(CARE_PHOTO_LIMIT).toBe(12);
});
it('invite à localiser chaque plaie ou traumatisme sélectionné', () => {
  expect(needsFindingLocalisation('lesions', ['Plaie'])).toBe(true);
  expect(needsFindingLocalisation('lesions', ['Traumatisme'])).toBe(true);
  expect(needsFindingLocalisation('lesions', [])).toBe(false);
});
it('invite à localiser une anomalie unguéale mais pas un ongle sans particularité', () => {
  expect(needsFindingLocalisation('ongles', ['Ongle incarné'])).toBe(true);
  expect(needsFindingLocalisation('ongles', ['Mycose / Onychomycose'])).toBe(true);
  expect(needsFindingLocalisation('ongles', ['Sans particularité'])).toBe(false);
});