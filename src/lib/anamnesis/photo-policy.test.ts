import { describe, it, expect } from 'vitest';
import { newVisit } from './model';
import { AFTER_PHOTO_TITLES, BEFORE_PHOTO_TITLES, photoAcceptanceError, photoConsentError } from './photo-policy';
describe('photos de soins',()=>{
  it('prévoit six vues et deux titres libres',()=>expect([...BEFORE_PHOTO_TITLES]).toEqual(['Avant','Arrière','Voûte plantaire (dessus)','Dessous','Gauche','Droit','','']));
  it('guide six vues après et garde deux vues complémentaires libres',()=>{expect(AFTER_PHOTO_TITLES).toEqual(BEFORE_PHOTO_TITLES);expect(AFTER_PHOTO_TITLES.length).toBe(8);expect(AFTER_PHOTO_TITLES.slice(6)).toEqual(['','']);});
  it.each(['pattes de chat','bureau','plafond'])('refuse une photo de %s sans pied humain',()=>expect(photoAcceptanceError({humanFoot:false,matchesView:true,usable:true,reason:''})).not.toBeNull());
  it('refuse une vue différente du titre',()=>expect(photoAcceptanceError({humanFoot:true,matchesView:false,usable:true,reason:'Talon absent.'})).not.toBeNull());
  it('refuse une photo impossible à vérifier',()=>expect(photoAcceptanceError({humanFoot:true,matchesView:true,usable:false,reason:'Floue.'})).not.toBeNull());
  it('accepte un pied humain net dans la vue attendue',()=>expect(photoAcceptanceError({humanFoot:true,matchesView:true,usable:true,reason:''})).toBeNull());
  it('exige un accord daté attribué et une méthode pour les photos',()=>{
    const v=newVisit();v.photosAvant=[{id:'test',data:'test'}];
    expect(photoConsentError([v])).not.toBeNull();
    v.photoConsent={granted:true,method:'Accord oral',at:'2026-11-20T11:33:00Z',practitioner:'Peggy'};
    expect(photoConsentError([v])).toBeNull();
    v.photoConsent.method='';expect(photoConsentError([v])).not.toBeNull();
  });
});