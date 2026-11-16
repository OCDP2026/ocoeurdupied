import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Eye, EyeOff } from 'lucide-react';
import { completeInitialPasswordChange } from '@/lib/team-management.functions';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
function PasswordField({id,label,value,onChange,autoComplete}:{id:string;label:string;value:string;onChange:(v:string)=>void;autoComplete:string}){
 const [show,setShow]=useState(false);
 return <><Label htmlFor={id}>{label}</Label><div className="relative"><Input id={id} className="pr-12" required type={show?'text':'password'} autoComplete={autoComplete} value={value} onChange={e=>onChange(e.target.value)}/><Button type="button" size="icon" variant="ghost" className="absolute right-0 top-0" aria-label={show?'Masquer le mot de passe':'Afficher le mot de passe'} onClick={()=>setShow(!show)}>{show?<EyeOff/>:<Eye/>}</Button></div></>;
}
export function TeamInitialPassword({onChanged}:{onChanged:()=>void}) {
 const change=useServerFn(completeInitialPasswordChange);
 const [current,setCurrent]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 return <form className="mx-auto grid max-w-sm gap-4" onSubmit={async e=>{e.preventDefault();if(password!==confirm){setError('Les deux nouveaux mots de passe doivent être identiques.');return;}setBusy(true);setError('');try{await change({data:{currentPassword:current,password}});onChanged();}catch(e){setError(e instanceof Error?e.message:'Changement interrompu.');}finally{setBusy(false);}}}><h2 className="text-xl font-semibold">Choisir votre mot de passe personnel</h2><PasswordField id="initial-current" label="Mot de passe temporaire" value={current} onChange={setCurrent} autoComplete="current-password"/><PasswordField id="initial-new" label="Nouveau mot de passe (au choix, 6 caractères minimum)" value={password} onChange={setPassword} autoComplete="new-password"/><PasswordField id="initial-confirm" label="Confirmer le nouveau mot de passe" value={confirm} onChange={setConfirm} autoComplete="new-password"/>{error&&<p role="alert">{error}</p>}<Button variant="medical" disabled={busy} type="submit">Enregistrer mon mot de passe</Button></form>;
}
