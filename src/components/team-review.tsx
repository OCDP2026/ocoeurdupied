import { useEffect,useState } from 'react';
import { X } from 'lucide-react';
import { Button } from './ui/button';
import { CABINET } from '@/lib/site-content';
export function TeamReview({onClose}:{onClose:()=>void}){
 const [qr,setQr]=useState(''),[error,setError]=useState(false);
 useEffect(()=>{void import('qrcode').then(m=>m.default.toDataURL(CABINET.googleReviewUrl,{width:768,margin:3,errorCorrectionLevel:'H'})).then(setQr).catch(()=>setError(true));},[]);
 return <div role="dialog" aria-modal="true" aria-label="AVIS PS" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-background p-6"><Button variant="medicalOutline" className="absolute right-4 top-4" aria-label="Fermer AVIS PS" onClick={onClose}><X/></Button><h2 className="text-2xl font-semibold">Ô Cœur du Pied</h2><p>Votre avis compte</p>{qr&&<img className="aspect-square w-full max-w-96" src={qr} alt="QR code vers les avis Google d’Ô Cœur du Pied"/>}{error&&<p>QR code indisponible.</p>}<Button variant="medicalOutline" asChild><a href={CABINET.googleReviewUrl} target="_blank" rel="noreferrer">Laisser un avis</a></Button></div>;
}