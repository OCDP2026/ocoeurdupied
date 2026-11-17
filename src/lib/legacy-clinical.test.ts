import { expect, it } from 'vitest';
import { documentText, importLegacyDocument, legacyBirthDate, legacyFolderMatches } from './legacy-clinical';
import { newPatient, newVisit } from './anamnesis/model';
it('reconnaît les noms inversés, accents et dates anciennes',()=>{
 const p={nom:'DUPONT',prenom:'Émilie',naissance:'1976-10-10'};
 expect(legacyFolderMatches('Émilie DUPONT - 10/10/1976',p)).toBe(true);
 expect(legacyFolderMatches('DUPONT Emilie',p)).toBe(true);
 expect(legacyFolderMatches('DUPONT Emilie - 10.10.1980',p)).toBe(false);
 expect(legacyFolderMatches('DUPONT Emma',p)).toBe(false);
 expect(legacyBirthDate('10.10.76')).toBe('1976-10-10');
});
it('conserve intégralement le texte et ne réimporte pas la même anamnèse',()=>{
 const p={...newPatient(),visits:[newVisit()]};
 const result=importLegacyDocument('24/02/24 : suivi et photos',p,'old-document');
 expect(result.visits[1]?.anamnese).toBe('24/02/24 : suivi et photos');
 expect(result.visits[0]).toEqual(p.visits[0]);
 expect(importLegacyDocument('24/02/24 : suivi et photos',result,'old-document').visits).toHaveLength(2);
});
it('lit les tableaux Google sans perdre les cellules',()=>expect(documentText([{table:{tableRows:[{tableCells:[{content:[{paragraph:{elements:[{textRun:{content:'DATE\n'}}]}}]},{content:[{paragraph:{elements:[{textRun:{content:'24/02/24\n'}}]}}]}]}]}}])).toBe('DATE | 24/02/24\n'));
import { legacyVisitDate } from './legacy-clinical';
import { it as visitIt, expect as visitExpect } from 'vitest';
visitIt('reads the visit date of old Drive visit folders', () => {
  visitExpect(legacyVisitDate('5 - 15.10.26 - VEREECKEN Robby')).toBe('2026-10-15');
  visitExpect(legacyVisitDate('VEREECKEN Robby - 04.01.1985')).toBe('');
});
