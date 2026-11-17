import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { listLegacyPatientFolders, importLegacyPatientFolder } from '@/lib/legacy-import.functions';

type Folder={id:string;name:string;suggestedBirthDate:string};
function suggestName(name:string){const words=name.replace(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})\b/g,'').replace(/[-–—_]+/g,' ').trim().split(/\s+/);return {lastName:words[0]??'',firstName:words.slice(1).join(' ')};}

/** Admin-only: imports one old Drive patient folder at a time, after confirming name and birth date. */
export function LegacyDriveImport(){
 const list=useServerFn(listLegacyPatientFolders),run=useServerFn(importLegacyPatientFolder);
 const [folders,setFolders]=useState<Folder[]|null>(null),[search,setSearch]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [chosen,setChosen]=useState<Folder|null>(null),[form,setForm]=useState({lastName:'',firstName:'',birthDate:''}),[result,setResult]=useState<{ok:boolean;bookingId:string|null;error:string}|null>(null);
 async function load(){setBusy(true);setError('');try{setFolders(await list());}catch(e){setError(e instanceof Error?e.message:'Liste indisponible.');}finally{setBusy(false);}}
 function pick(f:Folder){setChosen(f);setResult(null);setForm({...suggestName(f.name),birthDate:f.suggestedBirthDate});}
 async function confirm(){if(!chosen)return;setBusy(true);setResult(null);try{setResult(await run({data:{folderId:chosen.id,...form}}));}catch(e){setResult({ok:false,bookingId:null,error:e instanceof Error?e.message:'Import interrompu.'});}finally{setBusy(false);}}
 const shown=(folders??[]).filter(f=>f.name.toLowerCase().includes(search.toLowerCase())).slice(0,60);
 return <section className="grid gap-3 border-t border-border pt-4" aria-label="Importer depuis le Drive Dossier Patient">
  <h3 className="text-xl font-semibold">Importer un ancien dossier (Drive « Dossier Patient »)</h3>
  <p className="text-sm text-muted-foreground">Un dossier à la fois : choisissez-le, vérifiez le nom et la date de naissance, puis confirmez. L’ancienne anamnèse est reprise dans la fiche du patient, sans doublon, et le document d’origine est conservé.</p>
  {!folders&&<Button variant="medical" disabled={busy} onClick={()=>void load()}>{busy?'Chargement…':'Afficher les dossiers du Drive'}</Button>}
  {error&&<p role="alert">{error}</p>}
  {folders&&!chosen&&<><Input aria-label="Rechercher un dossier" placeholder="Rechercher par nom" value={search} onChange={e=>setSearch(e.target.value)}/><p className="text-sm">{folders.length} dossiers</p><ul className="grid gap-2">{shown.map(f=><li key={f.id}><Button variant="medicalOutline" className="w-full justify-start text-left" onClick={()=>pick(f)}>{f.name}</Button></li>)}</ul></>}
  {chosen&&<form className="grid gap-3 rounded-md border border-border p-3" onSubmit={e=>{e.preventDefault();void confirm();}}>
   <p>Dossier choisi : <strong>{chosen.name}</strong></p>
   <label className="grid gap-1">Nom<input className="input" required value={form.lastName} onChange={e=>setForm({...form,lastName:e.target.value})}/></label>
   <label className="grid gap-1">Prénom<input className="input" required value={form.firstName} onChange={e=>setForm({...form,firstName:e.target.value})}/></label>
   <label className="grid gap-1">Date de naissance<input className="input" type="date" required value={form.birthDate} onChange={e=>setForm({...form,birthDate:e.target.value})}/></label>
   <div className="flex flex-wrap gap-2"><Button variant="medical" type="submit" disabled={busy}>{busy?'Import en cours…':'Je confirme : importer ce dossier'}</Button><Button variant="medicalOutline" type="button" onClick={()=>{setChosen(null);setResult(null);}}>Choisir un autre dossier</Button></div>
   {result&&<div role="status" className="grid gap-2"><p>{result.ok?'Dossier importé dans la fiche du patient.':result.error}</p>{result.bookingId&&<Button variant="medical" asChild><Link to="/anamnese/$bookingId" params={{bookingId:result.bookingId}}>Ouvrir l’anamnèse</Link></Button>}</div>}
  </form>}
 </section>;
}
