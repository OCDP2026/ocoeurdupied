import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Sparkles, Check } from 'lucide-react';
import { Button } from '../ui/button';
import { PhotoPicker } from './form';
import { analyzePodologyPhotos } from '@/lib/podology-photo.functions';
import { applyPhotoAnalysis } from '@/lib/anamnesis/photo-analysis';
import { CARE_PHOTO_LIMIT } from '@/lib/anamnesis/podology';
import type { Photo, Visit } from '@/lib/anamnesis/model';

export function PhotoAssistance({v,setV,bookingId}:{v:Visit;setV:<K extends keyof Visit>(k:K,value:Visit[K])=>void;bookingId?:string | undefined}) {
  const analyze=useServerFn(analyzePodologyPhotos);
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const current=useRef(v);current.current=v;
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const photoKey=v.photosAvant.map(p=>p.id).join(',')+'|'+v.photosApres.map(p=>p.id).join(',');
  const requested=useRef(photoKey);
  const pending=useRef(false);
  const images=async(photos:Photo[])=>Promise.all(photos.map(async p=>{
    if(p.data.startsWith('data:image/'))return p.data;
    const r=await fetch(p.data);if(!r.ok)throw new Error('Une photo a expiré. Rouvrez la fiche.');
    const blob=await r.blob();return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Photo illisible.'));reader.readAsDataURL(blob);});
  }));
  const run=async(compare:boolean)=>{
    if(pending.current)return;pending.current=true;setBusy(true);setError('');
    const visitId=current.current.id;
    try {
      const before=await images(current.current.photosAvant);const after=compare?await images(current.current.photosApres):[];
      const result=await analyze({data:{before,after,...(bookingId?{bookingId}:{})}});
      if(!mounted.current || current.current.id!==visitId || current.current.photosAvant.map(p=>p.id).join(',')+'|'+current.current.photosApres.map(p=>p.id).join(',')!==photoKey)return;
      const latest=current.current;
      if(compare){setV('aiReport',{text:result.report,validatedAt:null,photoKey});if(!latest.compteRendu?.trim())setV('compteRendu',result.report);}
      else {const applied=applyPhotoAnalysis(latest,result);setV('pieds',applied.pieds);setV('aiFields',applied.fields);}
      setV('aiWarnings',result.warnings);
    }catch(e){setError(e instanceof Error?e.message:'Analyse interrompue.');}
    finally{pending.current=false;setBusy(false);}
  };
  useEffect(()=>{if(v.photosAvant.length&&v.photosApres.length&&requested.current!==photoKey&&v.aiReport?.photoKey!==photoKey&&!pending.current){requested.current=photoKey;void run(true);}},[photoKey,busy]);
  return <div className="grid gap-4">
    <div className="grid gap-5 md:grid-cols-2"><div className="grid gap-3"><PhotoPicker label="AVANT le soin" max={CARE_PHOTO_LIMIT} photos={v.photosAvant} onChange={p=>setV('photosAvant',p)}/><Button variant="medical" type="button" disabled={busy||!v.photosAvant.length} onClick={()=>void run(false)}><Sparkles/>{busy?'Analyse en cours…':'Pré-remplir l’anamnèse via IA'}</Button></div><PhotoPicker label="APRÈS le soin" max={CARE_PHOTO_LIMIT} photos={v.photosApres} onChange={p=>setV('photosApres',p)}/></div>
    {error&&<p role="alert" className="text-destructive">{error}</p>}
    {busy&&<p role="status">Analyse des photos en cours…</p>}
    {!!v.photosApres.length&&!busy&&<Button type="button" variant="medicalOutline" onClick={()=>void run(true)}>Comparer les photos avant / après</Button>}
    {v.aiWarnings?.map((w,i)=><p key={i} className="podology-location-prompt">{w}</p>)}
    <label className="grid gap-2 font-semibold">Compte-rendu du soin réalisé<textarea className="input min-h-28 font-normal" value={v.compteRendu??''} onChange={e=>setV('compteRendu',e.target.value)}/></label>
    {v.aiReport&&<div className="grid gap-2"><span className="ai-review-badge">{v.aiReport.validatedAt?'Proposition IA validée':'Pré-rempli par IA - à valider'}</span>{v.aiReport.text!==v.compteRendu&&<><p className="text-sm whitespace-pre-wrap">{v.aiReport.text}</p><Button variant="medicalOutline" type="button" onClick={()=>setV('compteRendu',v.aiReport?.text??'')}>Reprendre cette proposition</Button></>}<Button variant="medicalOutline" type="button" onClick={()=>{if(v.aiReport)setV('aiReport',{...v.aiReport,validatedAt:new Date().toISOString()});setV('compteRenduValideLe',new Date().toISOString());}}><Check/>Valider le compte-rendu</Button></div>}
  </div>;
}