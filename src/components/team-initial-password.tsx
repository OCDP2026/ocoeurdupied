import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { completeInitialPasswordChange } from '@/lib/team-management.functions';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
export function TeamInitialPassword({onChanged}:{onChanged:()=>void}) {
 const change=useServerFn(completeInitialPasswordChange);
 const [current,setCurrent]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 return <form className="mx-auto grid max-w-sm gap-4" onSubmit={async e=>{e.preventDefault();if(password!==confirm){setError('Les deux nouveaux mots de passe doivent être identiques.');return;}setBusy(true);setError('');try{await change({data:{currentPassword:current,password}});onChanged();}catch(e){setError(e instanceof Error?e.message:'Changement interrompu.');}finally{setBusy(false);}}}><h2 className="text-xl font-semibold">Choisir votre mot de passe personnel</h2><Label htmlFor="initial-current">Mot de passe temporaire</Label><Input id="initial-current" required type="password" autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)}/><Label htmlFor="initial-new">Nouveau mot de passe (10 caractères minimum)</Label><Input id="initial-new" required minLength={10} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/><Label htmlFor="initial-confirm">Confirmer le nouveau mot de passe</Label><Input id="initial-confirm" required type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/>{error&&<p role="alert">{error}</p>}<Button variant="medical" disabled={busy} type="submit">Enregistrer mon mot de passe</Button></form>;
}