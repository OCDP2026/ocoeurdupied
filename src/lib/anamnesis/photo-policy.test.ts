import { describe, it, expect } from 'vitest';
import { newVisit } from './model';
import { BEFORE_PHOTO_TITLES, photoConsentError } from './photo-policy';
describe('photos de soins',()=>{
  it('prévoit six vues et deux titres libres',()=>expect([...BEFORE_PHOTO_TITLES]).toEqual(['Avant','Arrière','Voûte plantaire (dessus)','Dessous','Gauche','Droit','','']));
  it('exige un accord daté attribué et une méthode pour les photos',()=>{
    const v=newVisit();v.photosAvant=[{id:'test',data:'test'}];
    expect(photoConsentError([v])).not.toBeNull();
    v.photoConsent={granted:true,method:'Accord oral',at:'2026-11-20T11:33:00Z',practitioner:'Peggy'};
    expect(photoConsentError([v])).toBeNull();
    v.photoConsent.method='';expect(photoConsentError([v])).not.toBeNull();
  });
});