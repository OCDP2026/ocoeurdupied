import {it,expect} from 'vitest';
import {newPatient,newVisit} from './anamnesis/model';
import {renderClinicalPdf} from './clinical-pdf.server';
it('exporte le schéma annoté avec sa légende dans le dossier PDF',()=>{
 const v=newVisit();v.schemaPodologique={hidden:[],markers:[{id:'test',source:'',side:'droit',view:'dorsale',x:75,y:28,label:'REPERE_CLINIQUE_TEST'}]};
 const p={...newPatient(),nom:'TEST',prenom:'PDF',visits:[v]};
 const text=new TextDecoder().decode(renderClinicalPdf(p,'2026-11-20T11:00:00Z'));
 expect(text).toContain('%PDF');expect(text).toContain('REPERE_CLINIQUE_TEST');
});