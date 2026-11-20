import { describe, it, expect } from 'vitest';
import { newVisit } from './model';
import { applyPhotoAnalysis, automaticMarkers, visitMarkers, type PhotoAnalysis } from './photo-analysis';
const analysis:PhotoAnalysis={observations:[{side:'droit',group:'ongles',item:'Ongle incarné',localisation:['01 — Hallux'],details:'Aspect à vérifier',view:'dorsale'}],report:'',warnings:[]};
describe('Analyse photo et schéma',()=>{
  it('préremplit le bilan et garde la validation en attente',()=>{const r=applyPhotoAnalysis(newVisit(),analysis);expect(r.pieds.droit.constats['ongles']?.items).toEqual(['Ongle incarné']);expect(r.fields[0]?.validatedAt).toBe(null);});
  it('ne remplace pas les constats de la praticienne',()=>{const v=newVisit();v.pieds.droit.constats['ongles']={items:['Sans particularité'],details:'Examen clinique',localisation:[],photos:[]};expect(applyPhotoAnalysis(v,analysis).pieds.droit.constats['ongles']?.details).toBe('Examen clinique');});
  it('reprend plusieurs troubles visibles dans une section vide',()=>{const o=analysis.observations[0];if(!o)throw new Error('Observation manquante');const r=applyPhotoAnalysis(newVisit(),{...analysis,observations:[o,{...o,item:'Ongle cassé / Fissuré',localisation:['02 — Deuxième orteil']}]});expect(r.pieds.droit.constats['ongles']?.items).toEqual(['Ongle incarné','Ongle cassé / Fissuré']);});
  it('ne devine pas le côté non identifié',()=>{expect(applyPhotoAnalysis(newVisit(),{...analysis,observations:analysis.observations.map(o=>({...o,side:'indetermine'}))}).fields).toEqual([]);});
  it('place un hallux droit dorsal et garde le déplacement manuel',()=>{const v=newVisit();v.pieds=applyPhotoAnalysis(v,analysis).pieds;const m=automaticMarkers(v)[0];if(!m)throw new Error('Repère manquant');expect(m.view).toBe('dorsale');expect(m.x).toBe(75);v.schemaPodologique={markers:[{...m,x:81,y:35}],hidden:[]};expect(visitMarkers(v)[0]?.x).toBe(81);});
  it('ne rétablit pas un repère supprimé',()=>{const v=newVisit();v.pieds=applyPhotoAnalysis(v,analysis).pieds;const m=automaticMarkers(v)[0];if(!m)throw new Error('Repère manquant');v.schemaPodologique={markers:[],hidden:[m.source]};expect(visitMarkers(v)).toEqual([]);});
});