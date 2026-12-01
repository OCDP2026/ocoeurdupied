import { describe,it,expect } from 'vitest';
import { newVisit } from './model';
import { filterGallery,galleryPhotos,missingPhotoDate,photoDate,updatePhotoDate } from './photo-gallery';
describe('galerie patient',()=>{
  it('filtre par date de prise et vue dans toutes les visites',()=>{
    const a=newVisit(),b=newVisit();
    a.photosAvant=[{id:'a',data:'photo',slot:0,takenAt:'2026-11-20T13:34'}];
    b.photosApres=[{id:'b',data:'photo',title:'Talon',takenAt:'2026-11-19T12:00'}];
    const list=galleryPhotos([a,b]);
    expect(filterGallery(list,'2026-11-20','Pied gauche — Avant').map(p=>p.photo.id)).toEqual(['a']);
    expect(filterGallery(list,'2026-11-19','Talon').map(p=>p.photo.id)).toEqual(['b']);
    expect(filterGallery(list,'2026-11-19','Pied gauche — Avant')).toEqual([]);
  });
  it('ne confond pas ajout et prise pour les anciennes photos',()=>{
    const v=newVisit();v.photosAvant=[{id:'a',data:'photo',storagePath:'private/a',recordedAt:'2026-11-20T12:00Z'}];
    expect(filterGallery(galleryPhotos([v]),'sans-date','')).toHaveLength(1);
    expect(missingPhotoDate([v])).toBe(false);
  });
  it('exige une date de prise pour les nouvelles photos',()=>{
    const v=newVisit();v.photosAvant=[{id:'a',data:'photo'}];expect(missingPhotoDate([v])).toBe(true);
    const photo=v.photosAvant[0];if(photo)photo.takenAt='2026-11-20T13:34';expect(missingPhotoDate([v])).toBe(false);
  });
  it('respecte la date belge autour de minuit',()=>expect(photoDate('2026-11-19T23:30:00Z')).toBe('2026-11-20'));
  it('modifie la date d’une seule photo sans changer les autres visites',()=>{
    const a=newVisit(),b=newVisit();a.photosAvant=[{id:'a',data:'photo',takenAt:'2026-11-20T13:34'}];b.photosAvant=[{id:'b',data:'photo',takenAt:'2026-11-18T13:34'}];
    const changed=updatePhotoDate([a,b],a.id,'a','2026-11-19T13:34');
    expect(changed[0]?.photosAvant[0]?.takenAt).toBe('2026-11-19T13:34');expect(changed[1]?.photosAvant[0]?.takenAt).toBe('2026-11-18T13:34');expect(a.photosAvant[0]?.takenAt).toBe('2026-11-20T13:34');
  });
});