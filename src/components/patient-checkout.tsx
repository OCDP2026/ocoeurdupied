import { useEffect,useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from './ui/button';
import { Field } from './anamnesis/form';
import { chargeCents, defaultAccount, netPractitionerCents, type AccountValues } from '@/lib/accounting';
import { DEFAULT_DOCUMENT_KIND,issuerDefaults,type PatientDocument } from '@/lib/patient-document';
import { createPatientDocument,getPatientDocuments,sendPatientDocumentEmail,refreshPatientDocumentPdf,getPatientDocumentLink } from '@/lib/patient-documents.functions';
import { supabase } from '@/integrations/supabase/client';
import { whatsappNumber,whatsappDocumentUrl } from '@/lib/document-policy';
import { downloadTeamBlob } from '@/lib/team-exports';
import { Printer } from 'lucide-react';
import { printPatientDocument } from '@/lib/print-patient-document';
import { saveBookingAccount } from '@/lib/team-accounts.functions';
const PAYMENT_METHODS: ReadonlyArray<{ value: 'cash' | 'payconiq' | 'transfer' | 'invoice'; label: string }> = [
 { value: 'cash', label: 'Espèces' },
 { value: 'payconiq', label: 'Bancontact / QR' },
 { value: 'transfer', label: 'Virement' },
 { value: 'invoice', label: 'Facture' },
];
export function PatientCheckout({bookingId,location,practitioner,compact=false,onSaved}:{bookingId:string;location:string;practitioner:string;compact?:boolean;onSaved?:()=>void}){
 const create=useServerFn(createPatientDocument),load=useServerFn(getPatientDocuments),mail=useServerFn(sendPatientDocumentEmail);
 const refreshPdf=useServerFn(refreshPatientDocumentPdf),link=useServerFn(getPatientDocumentLink);
 const saveAccount=useServerFn(saveBookingAccount);
 const [amount,setAmount]=useState(defaultAccount(location).amount_cents/100),[parking,setParking]=useState(0),[method,setMethod]=useState<'cash'|'payconiq'|'transfer'|'invoice'>('cash'),[kind,setKind]=useState<'none'|'invoice'|'receipt'>(DEFAULT_DOCUMENT_KIND);
 const [collectedBySophie,setCollectedBySophie]=useState(false);
 const [chargeMode,setChargeMode]=useState<'percentage'|'fixed'>('percentage'),[commissionPercent,setCommissionPercent]=useState(20),[rentCents,setRentCents]=useState(0);
 const [careStartsAt,setCareStartsAt]=useState(''),[bookingPractitioner,setBookingPractitioner]=useState(practitioner);
 const [issuer,setIssuer]=useState(issuerDefaults[practitioner]??{name:practitioner,address:'',bce:'',iban:'',tax:''});
 const [docs,setDocs]=useState<PatientDocument[]>([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const refresh=()=>load({data:{bookingId}}).then(setDocs);
 useEffect(()=>{
  void refresh().catch(()=>setMessage('Documents inaccessibles.'));
  void Promise.all([
   supabase.from('booking_accounts').select('amount_cents,parking_cents,payment_method,charge_mode,commission_percent,rent_cents,collected_by_sophie').eq('booking_id',bookingId).maybeSingle(),
   supabase.from('bookings').select('starts_at,location,practitioner').eq('id',bookingId).single(),
  ]).then(([account,booking])=>{
   if(booking.data){
    setCareStartsAt(booking.data.starts_at);
    const prac=booking.data.practitioner||practitioner;
    setBookingPractitioner(prac);
    if(issuerDefaults[prac])setIssuer(issuerDefaults[prac]);
   }
   const data=account.data;
   if(data){
    setAmount(data.amount_cents/100);
    setParking(data.parking_cents/100);
    setChargeMode(data.charge_mode==='fixed'?'fixed':'percentage');
    setCommissionPercent(Number(data.commission_percent ?? 20));
    setRentCents(data.rent_cents ?? 0);
    setCollectedBySophie(Boolean(data.collected_by_sophie));
    if(data.payment_method==='cash'||data.payment_method==='payconiq'||data.payment_method==='transfer'||data.payment_method==='invoice'){setMethod(data.payment_method);}
   }else if(booking.data){
    setAmount(defaultAccount(booking.data.location,booking.data.starts_at).amount_cents/100);
    setCollectedBySophie(false);
   }
  });
 },[bookingId,load,practitioner]);
 const effectivePractitioner=bookingPractitioner||practitioner;
 const isSophieCare=effectivePractitioner.trim().toLowerCase()==='sophie';
 const careDateLabel=careStartsAt&&Number.isFinite(Date.parse(careStartsAt))?new Date(careStartsAt).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'2-digit',year:'numeric'}):'';
 const careMonthLabel=careStartsAt&&Number.isFinite(Date.parse(careStartsAt))?new Intl.DateTimeFormat('fr-BE',{timeZone:'Europe/Brussels',month:'long',year:'numeric'}).format(new Date(careStartsAt)):'';
 const previewAccount:AccountValues={amount_cents:Number.isFinite(amount)&&amount>=0?Math.round(amount*100):0,charge_mode:chargeMode,commission_percent:commissionPercent,rent_cents:rentCents,performed:true,collected_by_sophie:!isSophieCare&&collectedBySophie};
 const previewPartOcdp=chargeCents(previewAccount);
 const previewNet=netPractitionerCents(previewAccount);
 const euros=(cents:number)=>(cents/100).toLocaleString('fr-BE',{style:'currency',currency:'EUR'});
 async function download(d:PatientDocument){if(!d.storage_path)throw new Error('Archivage non terminé.');const {data,error}=await supabase.storage.from('patient-documents').download(d.storage_path);if(error||!data)throw new Error('Téléchargement refusé.');downloadTeamBlob(data,`${d.number}.pdf`);}
 async function action(fn:()=>Promise<void>){setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(e instanceof Error?e.message:'Action interrompue.');}finally{setBusy(false);}}
 function whatsapp(d:PatientDocument){
  const number=whatsappNumber(d.snapshot.recipient.tel);
  if(!/^\d{8,15}$/.test(number)){setMessage('Numéro WhatsApp non valide.');return;}
  const popup=window.open('about:blank','_blank');if(popup)popup.opener=null;
  void action(async()=>{try{const {url}=await link({data:{id:d.id}});const wa=whatsappDocumentUrl(number,d.kind==='invoice'?'facture':'reçu',d.number,url);if(popup)popup.location.href=wa;else window.location.href=wa;setMessage('WhatsApp est ouvert avec le message et le lien du document : appuyez sur « Envoyer ».');}catch(e){popup?.close();throw e;}});
 }
 return <section id={compact?undefined:'facturation'} className={`patient-checkout-block grid min-w-0 gap-4${compact?'':' border-t border-border pt-4'}`}>
  {!compact&&<h3 className="text-lg font-semibold">Encaissement &amp; documents</h3>}
  {careDateLabel&&<p className="text-sm text-muted-foreground">Soin du <strong>{careDateLabel}</strong> (Ma compta : <strong>{careMonthLabel}</strong>)</p>}
  <Field label="Montant du soin (€)">
   <input className="input checkout-amount-input w-full min-w-0" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={e=>setAmount(Number(e.target.value))}/>
  </Field>
  <div className="grid gap-2" role="group" aria-label="Moyen de paiement">
   <span className="text-sm font-semibold">Moyen de paiement</span>
   <div className="checkout-method-grid">
    {PAYMENT_METHODS.map(option=><button key={option.value} type="button" className={`checkout-method-btn${method===option.value?' is-selected':''}`} aria-pressed={method===option.value} onClick={()=>{setMethod(option.value);if(option.value==='invoice'&&kind==='receipt')setKind('invoice');}}>{option.label}</button>)}
   </div>
  </div>
  {!isSophieCare&&<label className="checkout-ocdp-toggle"><input type="checkbox" checked={collectedBySophie} onChange={e=>setCollectedBySophie(e.target.checked)}/><span>Encaissé chez OCDP (-80 % sur la part ÔCDP)</span></label>}
  <div className="checkout-summary-box">
   <p className="text-base font-bold">Total encaissé : {(amount+parking).toFixed(2).replace('.',',')} €</p>
   {!isSophieCare&&<p className="text-sm text-muted-foreground">Brut : {euros(previewAccount.amount_cents)} · Part ÔCDP ({collectedBySophie?'-80 %':chargeMode==='fixed'?'fixe':`${commissionPercent} %`}) : <strong>{euros(previewPartOcdp)}</strong> · Net praticienne : <strong>{euros(previewNet)}</strong></p>}
  </div>
  <Button variant="medical" className="checkout-submit-btn" disabled={busy} onClick={()=>void action(async()=>{
  if(!Number.isFinite(amount)||!Number.isFinite(parking)||amount<0||parking<0)throw new Error('Renseignez des montants positifs.');
  if(kind==='none'){
   const saved=await saveAccount({data:{booking_id:bookingId,amount_cents:Math.round(amount*100),parking_cents:Math.round(parking*100),charge_mode:chargeMode,commission_percent:commissionPercent,rent_cents:rentCents,payment_method:method,collected_by_sophie:!isSophieCare&&collectedBySophie,validation_status:'OK',performed:true}});
   setMessage(saved.performed?`Encaissement enregistré${careDateLabel?` pour le soin du ${careDateLabel} (${careMonthLabel})`:''}, sans document.`:'Montant enregistré, mais soin hors totaux : validation OK requise dans Ma compta.');
  }
  else{const d=await create({data:{bookingId,kind,amount:Math.round(amount*100),parking:Math.round(parking*100),method,collectedBySophie:!isSophieCare&&collectedBySophie,issuer}});await refresh();await download(d);setMessage(`PDF numéroté archivé dans le dossier privé${careMonthLabel?` (Ma compta : ${careMonthLabel})`:''}.`);}
 onSaved?.();
 })}>{busy?'Veuillez patienter…':method==='invoice'?'Créer la facture':'Valider l’encaissement'}</Button>
 {message&&<p role="status" className="checkout-status-msg">{message}</p>}
 <details className="checkout-extra-details" open={kind!=='none'||parking>0||undefined}>
  <summary>Stationnement, reçu ou facture PDF (optionnel)</summary>
  <div className="grid gap-3 pt-3">
   <Field label="Frais de stationnement (€)"><input className="input w-full min-w-0" type="number" inputMode="decimal" min="0" step="0.01" value={parking} onChange={e=>setParking(Number(e.target.value))}/></Field>
   <Field label="Document patient">
    <label className="flex min-h-12 items-center gap-2"><input type="checkbox" className="size-5 shrink-0" checked={kind!=='none'} onChange={e=>setKind(e.target.checked?(method==='invoice'?'invoice':'receipt'):'none')}/>Reçu / Facture patient</label>
    <select disabled={kind==='none'} className="input w-full min-w-0" value={kind} onChange={e=>{const v=e.target.value;if(v==='none'||v==='invoice'||v==='receipt'){setKind(v);if(method==='invoice'&&v!=='invoice')setMethod('transfer');}}}><option value="none">Aucun</option><option value="invoice">Facture</option><option value="receipt">Reçu</option></select>
   </Field>
   {kind!=='none'&&<details><summary className="font-semibold">Coordonnées de l’émettrice indépendante</summary><div className="grid gap-3 py-3">{([['name','Nom complet'],['address','Adresse professionnelle'],['bce','Numéro BCE'],['iban','Compte bancaire'],['tax','Régime TVA / mention légale confirmée']] as const).map(([key,label])=><Field label={label} key={key}><input className="input" value={issuer[key]} onChange={e=>setIssuer({...issuer,[key]:e.target.value})}/></Field>)}</div></details>}
  </div>
 </details>
 {!!docs.length&&<ul className="grid gap-3">{docs.map(d=><li key={d.id} className="border-b border-border pb-3"><p className="font-semibold">{d.kind==='invoice'?'Facture':'Reçu'} · {d.number}</p><p className="text-sm">Destinataire : {d.snapshot.recipient.nom} {d.snapshot.recipient.prenom}</p><div className="billing-document-actions"><Button variant="medicalOutline" disabled={busy||!d.storage_path} onClick={()=>void action(()=>printPatientDocument(d.storage_path))}><Printer />{d.kind==='invoice'?'Imprimer la facture':'Imprimer le reçu'}</Button><Button variant="medicalOutline" disabled={busy} onClick={()=>void action(()=>download(d))}>Télécharger PDF</Button><Button variant="medicalOutline" disabled={busy} onClick={()=>void action(async()=>{await refreshPdf({data:{id:d.id}});await refresh();setMessage('Présentation actualisée avec le logo. Numéro et montants conservés, ancien PDF conservé.');})}>Actualiser le PDF avec le logo</Button><Button variant="medicalOutline" disabled={busy||!d.snapshot.recipient.email} onClick={()=>void action(async()=>{await mail({data:{id:d.id,requestId:crypto.randomUUID()}});setMessage('E-mail envoyé avec un lien personnel sans expiration automatique.');})}>Envoyer par E-mail</Button><Button variant="medicalOutline" disabled={busy||!d.snapshot.recipient.tel} onClick={()=>whatsapp(d)}>Envoyer par WhatsApp</Button></div></li>)}</ul>}</section>;
}