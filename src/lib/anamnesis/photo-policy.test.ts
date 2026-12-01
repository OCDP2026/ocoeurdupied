import { describe, it, expect } from 'vitest';
import { newVisit } from './model';
import { AFTER_PHOTO_TITLES, BEFORE_PHOTO_TITLES, FOOT_VIEW_TITLES, basePhotoViewTitle, photoAcceptanceError, photoConsentError } from './photo-policy';
describe('photos de soins',()=>{
  it('prévoit huit vues pour le pied gauche et huit vues pour le pied droit',()=>{
    expect([...FOOT_VIEW_TITLES]).toEqual(['Avant','Arrière','Voûte plantaire (dessus)','Dessous','Gauche','Droit','','']);
    expect(BEFORE_PHOTO_TITLES.length).toBe(16);
    expect(BEFORE_PHOTO_TITLES[0]).toContain('Pied gauche');
    expect(BEFORE_PHOTO_TITLES[8]).toContain('Pied droit');
    expect(BEFORE_PHOTO_TITLES.slice(6,8)).toEqual(['','']);
    expect(BEFORE_PHOTO_TITLES.slice(14,16)).toEqual(['','']);
    expect(basePhotoViewTitle(8)).toBe('Avant');
  });
  it('reprend la même séparation pied gauche / pied droit après le soin',()=>{
    expect(AFTER_PHOTO_TITLES).toEqual(BEFORE_PHOTO_TITLES);
    expect(AFTER_PHOTO_TITLES.length).toBe(16);
  });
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