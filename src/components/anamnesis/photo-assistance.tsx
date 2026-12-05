import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Sparkles, Check } from 'lucide-react';
import { Button } from '../ui/button';
import { Dictate, PhotoPicker } from './form';
import { appendClinicalDictation } from '@/lib/anamnesis/dictation';
import { analyzePodologyPhotos } from '@/lib/podology-photo.functions';
import { applyPhotoAnalysis } from '@/lib/anamnesis/photo-analysis';
import { CARE_PHOTO_LIMIT } from '@/lib/anamnesis/podology';
import type { Photo, Visit } from '@/lib/anamnesis/model';
import { photoViewLabel } from './photo-view-guide';
import { AFTER_PHOTO_TITLES, BEFORE_PHOTO_TITLES } from '@/lib/anamnesis/photo-policy';
import { formatUserErrorMessage } from '@/lib/user-error-message';

async function normalizeForAi(dataUrl: string): Promise<string> {
  if (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return dataUrl;
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Photo illisible pour l’analyse IA.'));
    el.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1600 / Math.max(img.width || 1, img.height || 1));
  canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
  canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function PhotoAssistance({v,setV,bookingId,defaultPractitioner}:{v:Visit;setV:<K extends keyof Visit>(k:K,value:Visit[K])=>void;bookingId?:string | undefined;defaultPractitioner?:string | undefined}) {
  const analyze=useServerFn(analyzePodologyPhotos);
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const current=useRef(v);current.current=v;
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const photoKey=v.photosAvant.map(p=>p.id).join(',')+'|'+v.photosApres.map(p=>p.id).join(',');
  const pending=useRef(false);
  const images=async(photos:Photo[])=>Promise.all(photos.filter(p=>Boolean(p.data)).map(async p=>{
    if(p.data.startsWith('data:image/'))return normalizeForAi(p.data);
    const r=await fetch(p.data);if(!r.ok)throw new Error('Une photo a expiré. Rouvrez la fiche.');
    const blob=await r.blob();
    const raw=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Photo illisible.'));reader.readAsDataURL(blob);});
    return normalizeForAi(raw);
  }));
  const run=async(compare:boolean)=>{
    if(pending.current)return;pending.current=true;setBusy(true);setError('');
    const visitId=current.current.id;
    try {
      const beforeList=current.current.photosAvant.filter(p=>Boolean(p.data));
      const afterList=current.current.photosApres.filter(p=>Boolean(p.data));
      const useAfterAsBefore=!compare&&!beforeList.length&&afterList.length>0;
      const primarySource=useAfterAsBefore?afterList:beforeList;
      const before=await images(primarySource);const after=compare?await images(afterList):[];
      if(!before.length)throw new Error(compare?'Ajoutez au moins une photo avant et après le soin pour comparer.':'Ajoutez au moins une photo pour lancer l’analyse.');
      const viewOf=(p:Photo,i:number)=>typeof p.slot==='number'?photoViewLabel(p.slot):(p.title?.trim()||photoViewLabel(i));
      const result=await analyze({data:{before,after,beforeViews:primarySource.map(viewOf),afterViews:compare?afterList.map(viewOf):[],...(bookingId?{bookingId}:{})}});
      if(!mounted.current || current.current.id!==visitId || current.current.photosAvant.map(p=>p.id).join(',')+'|'+current.current.photosApres.map(p=>p.id).join(',')!==photoKey)return;
      const latest=current.current;
      if(compare){setV('aiReport',{text:result.report,validatedAt:null,photoKey});if(!latest.compteRendu?.trim())setV('compteRendu',result.report);}
      else {const applied=applyPhotoAnalysis(latest,result);setV('pieds',applied.pieds);setV('aiFields',applied.fields);}
      setV('aiWarnings',[...result.warnings,...(result.photoIssues??[]).map(issue=>{const photos=issue.stage==='AVANT'?latest.photosAvant:latest.photosApres;const p=photos[issue.index-1];return `${issue.stage} — photo ${issue.index} (${photoViewLabel(p?.slot??issue.index-1)}) : ${issue.defect} ${issue.guidance}`;})]);
    }catch(e){setError(formatUserErrorMessage(e,'Analyse interrompue.'));}
    finally{pending.current=false;setBusy(false);}
  };
  const fallbackPractitioner=v.praticienne||(defaultPractitioner==='Peggy'||defaultPractitioner==='Lucie'||defaultPractitioner==='Sophie'?defaultPractitioner:'');
  const hasAnyPhoto=v.photosAvant.length>0||v.photosApres.length>0;
  return <div className="grid gap-4">
    <fieldset className="grid gap-3 rounded-lg border border-border p-3"><legend className="font-semibold">Autorisation de prise de photos</legend>
      <label className="flex min-h-12 items-center gap-3"><input type="checkbox" checked={v.photoConsent?.granted ?? false} onChange={e=>{const checked=e.target.checked;setV('photoConsent',{method:v.photoConsent?.method||'Accord oral',at:v.photoConsent?.at||new Date().toISOString(),practitioner:v.photoConsent?.practitioner||fallbackPractitioner,...v.photoConsent,granted:checked,...(checked&&!v.photoConsent?.method?{method:'Accord oral'}:{}),...(checked&&!v.photoConsent?.practitioner&&fallbackPractitioner?{practitioner:fallbackPractitioner}:{})});}}/>Le patient autorise la prise de photos pour son dossier de soins</label>
      {v.photoConsent && <><label className="grid gap-1">Méthode de l’autorisation<select className="input" value={v.photoConsent.method} onChange={e=>{if(v.photoConsent)setV('photoConsent',{...v.photoConsent,method:e.target.value});}}><option value="">Choisir</option><option>Accord oral</option><option>Accord écrit</option><option>Accord du représentant légal</option></select></label>
      <label className="grid gap-1">Date et heure de l’autorisation<input className="input" type="datetime-local" value={v.photoConsent.at ? new Date(new Date(v.photoConsent.at).getTime()-new Date(v.photoConsent.at).getTimezoneOffset()*60000).toISOString().slice(0,16) : ''} onChange={e=>{if(v.photoConsent)setV('photoConsent',{...v.photoConsent,at:e.target.value ? new Date(e.target.value).toISOString() : ''});}}/></label>
      <label className="grid gap-1">Praticienne ayant recueilli l’accord<select className="input" value={v.photoConsent.practitioner} onChange={e=>{if(v.photoConsent)setV('photoConsent',{...v.photoConsent,practitioner:e.target.value});}}><option value="">Choisir</option>{['Peggy','Lucie','Sophie'].map(p=><option key={p}>{p}</option>)}</select></label></>}
    </fieldset>
    <div className="grid gap-4"><div className="grid gap-2.5"><PhotoPicker label="AVANT le soin" titles={BEFORE_PHOTO_TITLES} max={CARE_PHOTO_LIMIT} photos={v.photosAvant} onChange={p=>setV('photosAvant',p)}/><Button variant="medical" type="button" disabled={busy||!hasAnyPhoto} onClick={()=>void run(false)}><Sparkles/>{busy?'Analyse en cours…':'Pré-remplir l’anamnèse via IA'}</Button></div><PhotoPicker label="APRÈS le soin" titles={AFTER_PHOTO_TITLES} max={CARE_PHOTO_LIMIT} photos={v.photosApres} onChange={p=>setV('photosApres',p)}/></div>
    {error&&<p role="alert" className="text-destructive">{error}</p>}
    {busy&&<p role="status">Analyse des photos en cours…</p>}
    {!!v.photosAvant.length&&!!v.photosApres.length&&!busy&&<Button type="button" variant="medicalOutline" onClick={()=>void run(true)}>Comparer les photos avant / après</Button>}
    {v.aiWarnings?.map((w,i)=><p key={i} className="podology-location-prompt">{w}</p>)}
    <div className="photo-report-heading"><strong>Compte-rendu du soin réalisé</strong><Dictate onText={text=>setV('compteRendu',appendClinicalDictation(current.current.compteRendu??'',text))}/></div>
    <label className="grid gap-2"><span className="sr-only">Compte-rendu du soin réalisé</span><textarea className="input min-h-28 font-normal" value={v.compteRendu??''} onChange={e=>setV('compteRendu',e.target.value)}/></label>
    {v.aiReport&&<div className="grid gap-2"><span className="ai-review-badge">{v.aiReport.validatedAt?'Proposition IA validée':'Pré-rempli par IA - à valider'}</span>{v.aiReport.text!==v.compteRendu&&<><p className="text-sm whitespace-pre-wrap">{v.aiReport.text}</p><Button variant="medicalOutline" type="button" onClick={()=>setV('compteRendu',v.aiReport?.text??'')}>Reprendre cette proposition</Button></>}<Button variant="medicalOutline" type="button" onClick={()=>{if(v.aiReport)setV('aiReport',{...v.aiReport,validatedAt:new Date().toISOString()});setV('compteRenduValideLe',new Date().toISOString());}}><Check/>Valider le compte-rendu</Button></div>}
  </div>;
}