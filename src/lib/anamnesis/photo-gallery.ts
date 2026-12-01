import type { Photo, Visit } from './model';
import { BEFORE_PHOTO_TITLES } from './photo-policy';
export type GalleryPhoto = { photo: Photo; visitId: string; visitDate: string; stage: string; view: string; date: string };
export function photoDate(value?: string): string {
  if (!value || !Number.isFinite(new Date(value).getTime())) return '';
  if (!/(Z|[+-]\d\d:\d\d)$/.test(value)) return value.slice(0,10);
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels'}).format(new Date(value));
}
export function galleryPhotos(visits: Visit[]): GalleryPhoto[] {
  return visits.flatMap(v => (['photosAvant','photosApres','photosPansement'] as const).flatMap((key) => (v[key] ?? []).map((photo,i) => ({photo,visitId:v.id,visitDate:v.date,stage:key==='photosAvant'?'Avant':key==='photosApres'?'Après':'Pansement',view:photo.title?.trim() || (photo.source==='timetree'?'Photo TimeTree':key==='photosAvant'?BEFORE_PHOTO_TITLES[photo.slot ?? i]:'') || 'Vue libre',date:photoDate(photo.takenAt)})))).sort((a,b)=>b.date.localeCompare(a.date));
}
export function filterGallery(photos: GalleryPhoto[], date: string, view: string): GalleryPhoto[] {
  return photos.filter(p => (!date || (date==='sans-date'?!p.date:p.date===date)) && (!view || p.view===view));
}
export function missingPhotoDate(visits: Visit[]): boolean {
  return visits.some(v=>[...v.photosAvant,...v.photosApres,...v.photosPansement].some(p=>!p.storagePath&&!photoDate(p.takenAt)));
}
export function updatePhotoDate(visits: Visit[],visitId:string,photoId:string,date:string): Visit[] {
  return visits.map(v=>v.id!==visitId?v:{...v,photosAvant:v.photosAvant.map(p=>p.id===photoId?{...p,takenAt:date}:p),photosApres:v.photosApres.map(p=>p.id===photoId?{...p,takenAt:date}:p),photosPansement:v.photosPansement.map(p=>p.id===photoId?{...p,takenAt:date}:p)});
}