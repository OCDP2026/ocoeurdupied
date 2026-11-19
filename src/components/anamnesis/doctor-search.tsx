import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { searchDoctors } from '@/lib/doctor-directory.functions';
type Suggestion = Awaited<ReturnType<typeof searchDoctors>>['doctors'][number];
export function DoctorSearch({value,onChange,onSelect}:{value:string;onChange:(v:string)=>void;onSelect:(d:Suggestion)=>void}) {
  const search = useServerFn(searchDoctors);
  const [open,setOpen] = useState(false);
  const [rows,setRows] = useState<Suggestion[]>([]);
  const [message,setMessage] = useState('');
  const [loading,setLoading] = useState(false);
  useEffect(() => {
    if(!open || value.trim().length<2) { setRows([]); setLoading(false); setMessage(''); return; }
    let active=true; setLoading(true); setRows([]); setMessage('');
    const timer=setTimeout(()=>{void search({data:{name:value}}).then(r=>{if(active){setRows(r.doctors);setMessage(r.error || (r.doctors.length?'':'Aucun médecin trouvé.'));}}).catch(()=>{if(active)setMessage('La recherche n’a pas abouti. Réessayez.');}).finally(()=>{if(active)setLoading(false);});},350);
    return()=>{active=false;clearTimeout(timer);};
  },[value,open,search]);
  return <div className="grid gap-2"><label className="grid gap-2"><span>Médecin référant</span><input className="input" autoComplete="off" value={value} aria-expanded={open&&rows.length>0} aria-controls="doctor-suggestions" onFocus={()=>setOpen(true)} onChange={e=>{setOpen(true);onChange(e.target.value);}} onKeyDown={e=>{if(e.key==='Escape')setOpen(false);}} /></label>{open&&<>{loading&&<p role="status" className="text-sm">Recherche dans Health PRO…</p>}{message&&<p role="status" className="text-sm">{message}</p>}<ul id="doctor-suggestions" className="grid gap-2">{rows.map(d=><li key={d.id}><Button variant="medicalOutline" className="h-auto min-h-12 w-full flex-col items-start whitespace-normal text-left" onClick={()=>{onSelect(d);setOpen(false);setRows([]);}}><strong>{d.name}</strong><span className="text-sm">{d.address||'Adresse non renseignée'} · {d.phone||'Téléphone non renseigné'}</span></Button></li>)}</ul></>}</div>;
}