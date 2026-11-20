import { expect, it } from 'vitest';
import { newVisit } from './model';
import { clawLocalisationError, emptyFinding, needsClawLocalisation } from './podology';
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