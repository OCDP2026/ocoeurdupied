import { PractitionerField } from './practitioner-field';
import { PatientAddressAlert } from './patient-address-alert';
import { TeamSlotBrowser } from './team-slot-browser';
import { teamDateRange } from '@/lib/team-date-range';
import { patientAddressError, knownPatientLocation } from "@/lib/team-patient-validation";
import { saveTeamPatient, findExistingPatient, PatientExistsError } from "@/lib/team-patients";
import { PatientExistsAlert, type ExistingPatient } from './patient-exists-alert';
import { AddressSuggest } from "@/components/address-suggest";
import { ChangeReasonPicker } from './change-reason-picker';
import { TEAM_CHANGE_REASONS } from '@/lib/change-reasons';
import { Search } from 'lucide-react';
import { BookingTransferPanel } from './booking-transfer-panel';
import { useEffect,useRef,useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { appointmentFields, appointmentDraft } from '@/lib/team-appointment-fields';
import { useServerFn } from '@tanstack/react-start';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';
import { appointmentChangeSummary } from '@/lib/appointment-change-summary';
import { TeamPurgeBooking } from './team-purge-booking';
import { Field } from './anamnesis/form';
import { supabase } from '@/integrations/supabase/client';
import { getSlots } from '@/lib/booking.functions';
import { firstAvailable, nextAlternatives } from '@/lib/next-availability';
import {needsPatientAddress} from '@/lib/agenda-policy';
import { addressComplete, availabilityPractitioner } from '@/lib/booking-flow';
import { citiesForPostalCode } from '@/lib/postal-codes';
import { upcomingDates, referralOptions, TEAM_DEFAULT_REFERRAL } from '@/lib/booking-rules';
import { searchKnownPatients } from '@/lib/team-appointment-search.functions';
import { getTeamAppointment, saveTeamAppointment } from '@/lib/team-appointments.functions';
import { sectorFromAddress }  from '@/lib/home-sectors';
import { brusselsToUtc,timeToMinutes } from '@/lib/booking-rules';
import { getAnamnesis, saveAnamnesis } from '@/lib/anamnesis.functions';
import { newPatient, type Patient } from '@/lib/anamnesis/model';
import { IdentityStep } from './anamnesis/steps';
import { mergePatientDraft } from '@/lib/patient-dossier-draft';
import { storeClinicalPhotos } from '@/lib/clinical-photos';
import { formatUserErrorMessage, parsePrefillAddress } from '@/lib/user-error-message';
export function TeamAppointmentEditor({bookingId,onSaved,onClose,readOnly=false,initialStart,initialPractitioner,initialLocation,initialPostalCode,initialCity,presetSlot=false,patient,identity,onlyPractitioner,autoPropose,initiallyOpen=false,adminView=false,focusSection,initialAction='save'}:{identity?:Patient;patient?:{firstName:string;lastName:string;birthDate:string;phone:string;email:string;address:string;street?:string;postalCode?:string;city?:string;accessNotes?:string;bookingAddress?:string;location?:'cabinet'|'domicile'};bookingId?:string;onSaved:(info?:{starts:string;practitioner:string})=>void;onClose?:(()=>void)|undefined;readOnly?:boolean;initialStart?:string|undefined;initialPractitioner?:'Peggy'|'Lucie'|'Sophie'|undefined;initialLocation?:'cabinet'|'domicile'|undefined;initialPostalCode?:string|undefined;initialCity?:string|undefined;presetSlot?:boolean;onlyPractitioner?:'peggy'|'lucie'|'sophie';autoPropose?:boolean;initiallyOpen?:boolean;adminView?:boolean;focusSection?:'datetime'|'practitioner'|'address'|undefined;initialAction?:'save'|'cancel'}){
 const readAppointment=useServerFn(getTeamAppointment);
 const readIdentity=useServerFn(getAnamnesis),saveIdentity=useServerFn(saveAnamnesis);
 const prefill=parsePrefillAddress({bookingAddress:patient?.bookingAddress??patient?.address,bookingLocation:patient?.location??initialLocation,street:patient?.street??patient?.address,postalCode:patient?.postalCode??initialPostalCode,city:patient?.city??initialCity});
 const [step,setStep]=useState(1),[street,setStreet]=useState(prefill.street),[postalCode,setPostalCode]=useState(prefill.postalCode||initialPostalCode||''),[city,setCity]=useState(prefill.city||initialCity||'');
 const [pickedBookingId,setPickedBookingId]=useState('');
 const fetchSlots=useServerFn(getSlots); const [,setChoices]=useState<{start:number;practitioner:'peggy'|'lucie'|'sophie'}[]>([]);
 const [loading,setLoading]=useState(!!bookingId),[loadError,setLoadError]=useState(false),[cancelled,setCancelled]=useState(false); const save=useServerFn(saveTeamAppointment);const [open,setOpen]=useState(initiallyOpen||!!bookingId||!!initialStart||!!patient),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const navigate=useNavigate();
 const [alternatives,setAlternatives]=useState<{start:number;practitioner:'peggy'|'lucie'|'sophie'}[]>([]);
 const [searchingAlternatives,setSearchingAlternatives]=useState(false);
 const [own,setOwn]=useState<'peggy'|'lucie'|'sophie'|null>(null);const [isAdmin,setIsAdmin]=useState(false),[force,setForce]=useState(false),[silent,setSilent]=useState(false);
 useEffect(()=>{void supabase.auth.getUser().then(async({data})=>{if(!data.user)return;const r=await supabase.rpc('has_role',{_user_id:data.user.id,_role:'admin'});setIsAdmin(!!r.data);if(!r.data){const m=await supabase.from('team_members').select('display_name').eq('user_id',data.user.id).eq('active',true).maybeSingle();const n=m.data?.display_name?.toLowerCase();if(n==='peggy'||n==='lucie'||n==='sophie')setOwn(n);}});},[]);
 const allowAdmin=isAdmin&&adminView;
 useEffect(()=>{if(!allowAdmin){setForce(false);setSilent(false);setHistorical(false);}},[allowAdmin]);
 const [fromDate,setFromDate]=useState(''); const [browseFrom,setBrowseFrom]=useState(Date.now()); const [firstSlotDate,setFirstSlotDate]=useState(''); const [addressAlert,setAddressAlert]=useState(''); const [created,setCreated]=useState(false); const [changeReason,setChangeReason]=useState('');
 const setNextStart=(_value:number|null)=>setAlternatives([]);
 function chooseAlternative(c:{start:number;practitioner:'peggy'|'lucie'|'sophie'}){const local=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(c.start)).replace(' ','T');setDraft(previous=>({...previous,starts:local,practitioner:c.practitioner==='lucie'?'Lucie':c.practitioner==='sophie'?'Sophie':'Peggy'}));setAlternatives([]);setMessage('');}
 const [draft,setDraft]=useState({practitioner:(initialPractitioner??'Peggy') as 'Peggy'|'Lucie'|'Sophie',location:(patient?.location??initialLocation??'cabinet') as 'cabinet'|'domicile',starts:initialStart??'',firstName:patient?.firstName??'',lastName:patient?.lastName??'',birthDate:patient?.birthDate??'',phone:patient?.phone??'',email:patient?.email??'',address:prefill.fullAddress||patient?.address||'',sector:sectorFromAddress(prefill.fullAddress||initialPostalCode||'') ?.slug??'',accessNotes:patient?.accessNotes??identity?.adresseInfo??'',extraEmails:'',referral:identity?.referral||TEAM_DEFAULT_REFERRAL as (typeof referralOptions)[number]|'',referralOther:''});
 const [initialDraft,setInitialDraft]=useState<typeof draft|null>(null);
 const loadedAddress=initialDraft?.address?parsePrefillAddress({bookingAddress:initialDraft.address,bookingLocation:'domicile'}):null;
 const knownAddresses=[prefill,...(loadedAddress?[loadedAddress]:[])].filter(a=>a.street.trim()).map(a=>({street:a.street,postalCode:a.postalCode,city:a.city}));
 const [cancelArmed,setCancelArmed]=useState(initialAction==='cancel');
 const [confirmation,setConfirmation]=useState('');
 const [savedInfo,setSavedInfo]=useState<{starts:string;practitioner:string}|null>(null);
 function acknowledge(){setConfirmation('');if(savedInfo){onSaved(savedInfo);setSavedInfo(null);}}
 const dateTimeRef=useRef<HTMLInputElement|null>(null);
 const practitionerRef=useRef<HTMLSelectElement|null>(null);
 const addressRef=useRef<HTMLInputElement|null>(null);
 const locationRef=useRef<HTMLSelectElement|null>(null);
 const hasAppointmentChanges=Boolean(bookingId&&initialDraft&&JSON.stringify(draft)!==JSON.stringify(initialDraft));
 const target=availabilityPractitioner(allowAdmin,own,onlyPractitioner);
 const [patientMode,setPatientMode]=useState<'known'|'new'>('known'),[patientReady,setPatientReady]=useState(!!patient);
 const [newIdentity,setNewIdentity]=useState(()=>newPatient());
 const [patientSavedId,setPatientSavedId]=useState(''),[savingPatient,setSavingPatient]=useState(false),[patientSaveMsg,setPatientSaveMsg]=useState('');
 const [matches,setMatches]=useState<ExistingPatient[]>([]);
 const applyNewIdentityToDraft=()=>{const cp=newIdentity.cp??initialPostalCode??'';const commune=newIdentity.commune??initialCity??'';const addr=[newIdentity.adresse,`${cp} ${commune}`.trim()].filter(Boolean).join(', ');setStreet(newIdentity.adresse);setPostalCode(cp);setCity(commune);setDraft(d=>({...d,address:addr,sector:sectorFromAddress(addr)?.slug??d.sector,accessNotes:newIdentity.adresseInfo??'',firstName:newIdentity.prenom,lastName:newIdentity.nom,birthDate:newIdentity.naissance,phone:newIdentity.tel,email:newIdentity.email,referral:referralOptions.find(r=>r===newIdentity.referral)??d.referral,referralOther:newIdentity.referralOther??''}));};
 const registerPatient=async()=>{setSavingPatient(true);setPatientSaveMsg('');try{if(!patientSavedId){const existing=await findExistingPatient(newIdentity);if(existing.length)throw new PatientExistsError(existing);}const addressError=patientAddressError(newIdentity);if(addressError){setPatientSaveMsg(addressError);setAddressAlert(addressError);return;}const id=await saveTeamPatient(newIdentity,draft.practitioner,patientSavedId||undefined);setPatientSavedId(id);applyNewIdentityToDraft();if(historical&&newIdentity.tel.trim()&&newIdentity.email.trim())setPatientReady(true);setPatientSaveMsg('Fiche patient enregistrée dans Patients, même sans rendez-vous.');}catch(e){if(e instanceof PatientExistsError)setMatches(e.matches);else setPatientSaveMsg(e instanceof Error?e.message:'La fiche n’a pas pu être enregistrée. Réessayez.');}finally{setSavingPatient(false);}};
 const setPatientField=<K extends keyof Patient>(key:K,value:Patient[K])=>{setNewIdentity(p=>({...p,[key]:value}));setPatientReady(false);};
 const [historical,setHistorical]=useState(false),[reschedule,setReschedule]=useState<null|{firstName:string;lastName:string;birthDate:string;phone:string;email:string;address:string;location:'cabinet'|'domicile';practitioner:'Peggy'|'Lucie'|'Sophie'}>(null);
 const search=useServerFn(searchKnownPatients);const [query,setQuery]=useState(''),[found,setFound]=useState<{id:string;first_name:string;last_name:string;birth_date:string}[]>([]);
 async function findPatients(){setMessage('');try{const rows=await search({data:{query}});const seen=new Set<string>();setFound(rows.filter(r=>allowAdmin||!target||(r.related_practitioners??[r.practitioner.toLowerCase()]).includes(target)).filter(r=>{const k=`${r.last_name.toLowerCase()}|${r.first_name.toLowerCase()}|${r.birth_date}`;if(seen.has(k))return false;seen.add(k);return true;}).slice(0,10));if(!rows.length)setMessage('Aucun patient trouvé.');}catch(e){setMessage(e instanceof Error?e.message:'Recherche impossible.');}}
 async function pickPatient(id:string){
  if(id.startsWith('patient-')){
   const r=await supabase.from('team_patients').select('record').eq('id',id.slice(8)).single();
   if(r.error||!r.data){setMessage('Fiche inaccessible.');return;}
   const p=r.data.record as unknown as Patient;
   setNewIdentity(p);setPatientSavedId(id.slice(8));setPickedBookingId('');
   const nextStreet=p.adresse||'';const nextCp=p.cp||initialPostalCode||'';const nextCity=p.commune||initialCity||'';
   const assembled=[nextStreet,[nextCp,nextCity].filter(Boolean).join(' ')].filter(Boolean).join(', ');
   setStreet(nextStreet);setPostalCode(nextCp);setCity(nextCity);
   setDraft(d=>({...d,firstName:p.prenom,lastName:p.nom,birthDate:p.naissance,phone:p.tel,email:p.email,address:assembled,sector:sectorFromAddress(assembled)?.slug??d.sector,accessNotes:p.adresseInfo??''}));
   setFound([]);setQuery('');setPatientReady(true);
   if(historical)setStep(3);
   return;
  }
  const {data,error}=await supabase.from('bookings').select(appointmentFields).eq('id',id).single();
  if(error||!data){setMessage('Fiche inaccessible.');return;}
  const d=appointmentDraft(data);
  let fullAddress=d.address;let accessNotes=d.accessNotes;
  if(!/^(.*?),\s*([1-9]\d{3})\s+(.+)$/.test(fullAddress)){
   const saved=await supabase.from('team_patients').select('record').ilike('last_name',d.lastName).ilike('first_name',d.firstName).limit(5);
   const match=(saved.data??[]).map(row=>row.record as unknown as Patient).find(rec=>rec.naissance===d.birthDate&&rec.adresse);
   if(match){fullAddress=[match.adresse,[match.cp,match.commune].filter(Boolean).join(' ')].filter(Boolean).join(', ');accessNotes=accessNotes||match.adresseInfo||'';}
  }
  const home=presetSlot?draft.location==='domicile':knownPatientLocation(d.location)==='domicile';
  setFound([]);setQuery('');setPickedBookingId(id);setPatientSavedId('');
  const parsedAddr=parsePrefillAddress({bookingAddress:fullAddress,bookingLocation:home?'domicile':'cabinet',postalCode:initialPostalCode,city:initialCity});
  const nextStreet=parsedAddr.street;const nextCp=parsedAddr.postalCode;const nextCity=parsedAddr.city;
  const assembled=parsedAddr.fullAddress||fullAddress;
  setStreet(nextStreet);setPostalCode(nextCp);setCity(nextCity);
  setDraft(prev=>({...prev,firstName:d.firstName,lastName:d.lastName,birthDate:d.birthDate,phone:d.phone,email:d.email,extraEmails:d.extraEmails,address:assembled,sector:sectorFromAddress(assembled)?.slug??d.sector,accessNotes,referral:d.referral||prev.referral,referralOther:d.referralOther,location:home?'domicile':'cabinet'}));
  setPatientReady(true);
  if(historical)setStep(3);
 }
 useEffect(()=>{if(!bookingId)return;let active=true;setLoading(true);setLoadError(false);void readAppointment({data:{bookingId}}).then(data=>{if(!active)return;const loaded=appointmentDraft(data);setDraft(loaded);setInitialDraft(loaded);setCancelled(data.status==='cancelled');setLoading(false);}).catch(error=>{if(active){setLoading(false);setLoadError(true);setMessage(formatUserErrorMessage(error,'Le rendez-vous ne peut pas être chargé.'));}});return()=>{active=false;};},[bookingId,readAppointment]);
 async function propose(over?:{location:'cabinet'|'domicile';postalCode:string}){if(!allowAdmin&&!target){setMessage('Identification de la praticienne en cours. Réessayez dans un instant.');return;}const location=over?.location??draft.location,code=over?over.postalCode:postalCode;setBusy(true);setMessage('');try{const now=Date.now();const from=fromDate?Math.max(now,new Date(`${fromDate}T00:00:00`).getTime()):now;const found=await firstAvailable(teamDateRange(from).map(d=>d.date),from-1,async date=>{const r=await fetchSlots({data:{date,practitioner:target,location,postalCode:code}});if(r.error)throw new Error(r.error);return r.choices;});if(found){const r=await fetchSlots({data:{date:found.date,practitioner:target,location,postalCode:code}});setChoices(r.choices.filter(c=>c.start>=from));setBrowseFrom(now);setFirstSlotDate(found.date);setStep(2);}else setMessage('Aucune disponibilité vérifiée.');}catch{setMessage('Disponibilités indisponibles pour le moment.');}finally{setBusy(false);}}
 useEffect(()=>{if(autoPropose&&patient)void propose({location:patient.location??'cabinet',postalCode:prefill.postalCode});},[]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  if(!bookingId||!focusSection||loading||loadError)return;
  const target=focusSection==='datetime'?dateTimeRef.current:focusSection==='practitioner'?practitionerRef.current:draft.location==='domicile'?addressRef.current:locationRef.current;
  target?.scrollIntoView({behavior:'smooth',block:'center'});
  target?.focus({preventScroll:true});
 },[bookingId,focusSection,loading,loadError,draft.location]);
 async function submit(action:'save'|'cancel',thenReschedule=false){
  if(bookingId&&action==='save'&&!hasAppointmentChanges){setMessage('Modifiez d’abord une information du rendez-vous.');return;}
  if(bookingId&&!changeReason.trim()){setMessage('Choisissez une raison (avec « Autre », précisez-la).');return;}
  setBusy(true);setMessage('');try{const [day,hour]=draft.starts.split('T');if(action==='save'&&(!day||!hour))throw new Error('Date et heure requises.');const normalizedStart=day&&hour?new Date(brusselsToUtc(day,timeToMinutes(hour))).toISOString():undefined;const result=await save({data:action==='cancel'&&bookingId?{bookingId,action:'cancel',practitioner:draft.practitioner,location:draft.location,...(normalizedStart?{starts:normalizedStart}:{}),accessNotes:draft.accessNotes,changeReason,skipPatientEmail:silent&&allowAdmin}:{...draft,changeReason:bookingId?changeReason:'Nouveau rendez-vous',starts:normalizedStart??'',action:'save',...(force&&allowAdmin?{force:true}:{}),...(historical&&allowAdmin&&!bookingId?{historical:true}:{}),referral:draft.referral||undefined,...(silent&&allowAdmin?{skipPatientEmail:true}:{}),...(bookingId?{bookingId}:{})}});if(!result.ok){if(force){setMessage(result.error??'Refusé.');return;}setMessage(result.error??'Ce créneau n’est plus disponible.');if(action==='save'&&day&&hour&&/créneau|horaire|disponible/i.test(result.error??'')){const chosenPractitioner=draft.practitioner.toLowerCase() as 'peggy'|'lucie'|'sophie';const fallbackNext='nextStart' in result&&result.nextStart?[{start:result.nextStart,practitioner:chosenPractitioner}]:[];if(chosenPractitioner==='sophie'){setAlternatives(fallbackNext);if(!fallbackNext.length)setMessage('Ce créneau n’est plus disponible. Aucune alternative vérifiée pour le moment.');return;}setBusy(false);setSearchingAlternatives(true);try{const after=Math.max(Date.now(),brusselsToUtc(day,timeToMinutes(hour)));const code=postalCode||draft.address.match(/\b[1-9]\d{3}\b/)?.[0];const found=await nextAlternatives(upcomingDates(after,90).map(d=>d.date),after,async date=>{const r=await fetchSlots({data:{date,practitioner:bookingId?chosenPractitioner:target,location:draft.location,postalCode:code}});if(r.error)throw new Error(r.error);return r.choices;});const list=found.length?found:fallbackNext;setAlternatives(list);if(!list.length)setMessage('Ce créneau n’est plus disponible. Aucune alternative vérifiée pour le moment.');}catch{setAlternatives(fallbackNext);if(!fallbackNext.length)setMessage('Ce créneau n’est plus disponible. Les alternatives ne peuvent pas être vérifiées pour le moment.');}finally{setSearchingAlternatives(false);}}return;}setNextStart(null);if(action==='save'&&bookingId){setInitialDraft(draft);setCancelArmed(false);}if(action==='cancel'){setCancelled(true);setCancelArmed(false);if(thenReschedule)setReschedule({firstName:draft.firstName,lastName:draft.lastName,birthDate:draft.birthDate,phone:draft.phone,email:draft.email,address:draft.address,location:draft.location,practitioner:draft.practitioner});}if(!bookingId&&action==='save')setCreated(true);setMessage((action==='cancel'?'Rendez-vous annulé ; dossier conservé.':appointmentChangeSummary(initialDraft,draft))+('historical' in result&&result.historical?' Prise en charge passée ajoutée (sans agenda Google ni e-mail) ; marquez-la réalisée dans Ma compta.':result.emailSkipped?' Aucun e-mail envoyé au patient.':result.emailSent?' E-mail envoyé.':' E-mail non envoyé : utilisez le bouton de renvoi.'));if(bookingId){setSavedInfo({starts:draft.starts,practitioner:draft.practitioner});setConfirmation(action==='cancel'?'Rendez-vous annulé : créneau libéré, dossier et historique conservés.':appointmentChangeSummary(initialDraft,draft));}else onSaved({starts:draft.starts,practitioner:draft.practitioner});if(!bookingId&&action==='save'&&result.bookingId&&!historical){const identityToSave=identity??(patientSavedId||patientMode==='new'?{...newIdentity,adresse:street,cp:postalCode,commune:city,adresseInfo:draft.accessNotes}:undefined);if(identityToSave){try{const current=await readIdentity({data:{bookingId:result.bookingId}});if(!current.record)throw new Error('Fiche non disponible.');const dossier=current.record.dossier as unknown as Patient;await saveIdentity({data:{bookingId:result.bookingId,version:current.record.version,dossier:await storeClinicalPhotos(mergePatientDraft(dossier,identityToSave,draft),result.bookingId)}});}catch{setMessage('Rendez-vous enregistré, mais les informations complémentaires de la fiche n’ont pas pu être enregistrées. Réessayez depuis la fiche patient.');return;}}void navigate({to:'/anamnese/$bookingId',params:{bookingId:result.bookingId}});}}catch(e){setMessage(formatUserErrorMessage(e,'Action interrompue.'));}finally{setBusy(false);}
 }
 const syncAddressToDraft=()=>{
  const assembled=[street.trim(),[postalCode.trim(),city.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  setDraft(previous=>({...previous,address:assembled,sector:sectorFromAddress(assembled)?.slug??previous.sector}));
 };
 return <div className="team-appointment-editor grid gap-3">
  <PatientExistsAlert matches={matches} onClose={()=>setMatches([])} onResume={(id,p)=>{setNewIdentity(p);setPatientSavedId(id);setPatientMode("new");setPatientSaveMsg("Dossier existant repris, sans doublon.");}} />
  <PatientAddressAlert message={addressAlert} onClose={()=>setAddressAlert('')} />
  {loading&&<p role="status">Chargement du patient…</p>}
  {!bookingId&&!initialStart&&!patient&&!initiallyOpen&&<Button variant="medicalOutline" onClick={()=>setOpen(!open)}>Prendre rendez-vous</Button>}
  {!bookingId&&presetSlot&&draft.starts&&<div className="slot-practitioner rounded-md border p-3 text-sm font-semibold" data-tone={draft.practitioner.toLowerCase()}>Créneau présélectionné : {new Date(`${draft.starts}:00`).toLocaleString('fr-BE',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})} · {draft.practitioner} ({draft.location==='domicile'?'À domicile':'Au cabinet'})</div>}
  {draft.starts&&step===3&&!presetSlot&&<p className="font-semibold">Nouveau rendez-vous · {new Date(`${draft.starts}:00`).toLocaleString('fr-BE',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}</p>}
  {open&&!loading&&!loadError&&<form className="grid gap-3" onSubmit={e=>{e.preventDefault();void submit('save');}}><fieldset disabled={busy||readOnly}>
   {allowAdmin&&!readOnly&&!cancelled&&<div className="grid gap-1.5">
    <label className="flex items-center gap-2 rounded-md border border-border bg-muted/70 px-2.5 py-1.5 text-xs leading-snug"><input type="checkbox" checked={silent} onChange={e=>setSilent(e.target.checked)}/><span><strong>Sans e-mail patient (admin)</strong> — reprendre, annuler ou reporter sans prévenir le patient (alerte équipe conservée).</span></label>
    <label className="flex items-center gap-2 rounded-md border border-border bg-muted/70 px-2.5 py-1.5 text-xs leading-snug"><input type="checkbox" checked={force} onChange={e=>setForce(e.target.checked)}/><span><strong>Encodage forcé (admin)</strong> — hors zones ou hors horaires ; chevauchement praticienne toléré, 1 fauteuil cabinet.</span></label>
    {!bookingId&&<label className="flex items-center gap-2 rounded-md border border-border bg-muted/70 px-2.5 py-1.5 text-xs leading-snug"><input type="checkbox" checked={historical} onChange={e=>{setHistorical(e.target.checked);setStep(e.target.checked?3:1);setDraft(d=>({...d,starts:''}));}}/><span><strong>Prise en charge passée (admin)</strong> — soin depuis le 01.01.2025 pour la compta (sans Google ni e-mail).</span></label>}
   </div>}
   {!bookingId&&!patient&&!(patientSavedId&&patientReady)&&(step===1||historical)&&<section className="grid gap-3">
    <div className="grid grid-cols-2 gap-2" aria-label="Choix du patient">
     <Button type="button" className="h-auto min-h-12 whitespace-normal" variant={patientMode==='known'?'medical':'medicalOutline'} aria-pressed={patientMode==='known'} onClick={()=>{setPatientMode('known');setPatientReady(false);}}>Patient déjà connu</Button>
     <Button type="button" className="h-auto min-h-12 whitespace-normal" variant={patientMode==='new'?'medical':'medicalOutline'} aria-pressed={patientMode==='new'} onClick={()=>{setPatientMode('new');setPatientReady(false);setFound([]);}}>Créer Nouveau Patient</Button>
    </div>
    {patientMode==='known'?<div className="grid gap-2">
     <Field label="Patient déjà connu ? Nom, prénom ou date de naissance"><div className="flex gap-2"><input className="input" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(query.trim().length>=2)void findPatients();}}}/><Button type="button" variant="medicalOutline" size="icon" aria-label="Rechercher" disabled={query.trim().length<2} onClick={()=>void findPatients()}><Search /></Button></div></Field>
     {found.map(f=><Button key={f.id} type="button" variant="medicalOutline" onClick={()=>void pickPatient(f.id)}>{f.last_name.toUpperCase()} {f.first_name} · {new Date(`${f.birth_date}T12:00:00`).toLocaleDateString('fr-BE')}</Button>)}
    </div>:<><IdentityStep p={newIdentity} set={setPatientField} afterReference={<PractitionerField label="Praticienne" value={draft.practitioner} editable={allowAdmin} onChange={practitioner=>setDraft(d=>({...d,practitioner}))}/>}/>{patientSaveMsg&&<p role="status" className="text-sm font-semibold">{patientSaveMsg}</p>}<div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-stretch"><Button type="button" variant="medical" className="action-save-patient h-auto min-h-11 flex-1 whitespace-normal" disabled={savingPatient||!newIdentity.nom.trim()||!newIdentity.prenom.trim()||!newIdentity.naissance} onClick={()=>void registerPatient()}>{patientSavedId?'Patient enregistré ✓':'Enregistrer patient'}</Button>{patientSavedId&&!historical&&<Button type="button" variant="medical" className="h-auto min-h-11 flex-1 whitespace-normal" disabled={!newIdentity.nom.trim()||!newIdentity.prenom.trim()||!newIdentity.naissance||!newIdentity.tel.trim()||!newIdentity.email.trim()} onClick={()=>{applyNewIdentityToDraft();setPatientReady(true);setPatientMode('known');setMessage('');if(presetSlot&&draft.starts){setStep(3);}else{document.getElementById('appointment-location')?.scrollIntoView({block:'center',behavior:'smooth'});}}}>{presetSlot?'Continuer avec ce créneau':'Continuer vers date et heure'}</Button>}{onClose&&<Button type="button" variant="medicalOutline" className="h-auto min-h-11 sm:min-w-28" onClick={onClose}>Fermer</Button>}</div></>}
   </section>}
   {!bookingId&&step===1&&patientReady&&<>
   <div id="appointment-location" className="flex flex-wrap gap-2" aria-label="Lieu du rendez-vous">{(['cabinet','domicile'] as const).map(location=><Button key={location} type="button" variant={draft.location===location?'medical':'medicalOutline'} aria-pressed={draft.location===location} onClick={()=>{setDraft(previous=>({...previous,location}));setChoices([]);setMessage('');}}>{location==='cabinet'?'Au cabinet':'À domicile'}</Button>)}</div>
   {needsPatientAddress(draft.location)&&<p className="text-sm">Soin à domicile : 60 €. Les frais de parking éventuels sont à la charge du patient.</p>}
    <section className="patient-prefill-card grid gap-2 rounded-md border border-border bg-secondary/40 p-3" aria-label="Fiche patient pré-remplie">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <strong>Fiche dossier patient · {draft.lastName.toUpperCase()} {draft.firstName}</strong>
      {pickedBookingId&&<Button type="button" variant="medicalOutline" size="sm" asChild><Link to="/anamnese/$bookingId" params={{bookingId:pickedBookingId}}>Ouvrir le dossier complet</Link></Button>}
     </div>
     <p className="text-sm text-muted-foreground">
      {draft.birthDate?`Né(e) le ${new Date(`${draft.birthDate}T12:00:00`).toLocaleDateString('fr-BE')}`:''}{draft.phone?` · ${draft.phone}`:''}{draft.email?` · ${draft.email}`:''}
     </p>
    <p className="text-xs font-medium text-muted-foreground">Adresse du rendez-vous / prise en charge habituelle (modifiable si besoin) :</p>
     <Field label="Rue et numéro"><AddressSuggest className="input" value={street} onChange={setStreet} presets={knownAddresses} onPick={a=>{setStreet(a.street);setPostalCode(a.postalCode);setCity(a.city);}}/></Field>
     <div className="grid grid-cols-[7rem_1fr] gap-2">
      <Field label="Code postal"><input className="input" inputMode="numeric" maxLength={4} value={postalCode} onChange={e=>{const cp=e.target.value.replace(/\D/g,'');setPostalCode(cp);const c=citiesForPostalCode(cp);if(c.length)setCity(c[0]??'');}}/></Field>
      <Field label="Commune"><input className="input" list="editor-communes" value={city} onChange={e=>setCity(e.target.value)}/><datalist id="editor-communes">{citiesForPostalCode(postalCode).map(c=><option key={c} value={c}/>)}</datalist></Field>
     </div>
     <Field label="Précisions d’accès (stationnement, étage, digicode…)"><textarea className="input" rows={2} maxLength={500} value={draft.accessNotes} onChange={e=>setDraft({...draft,accessNotes:e.target.value})}/></Field>
     {sectorFromAddress(`${street}, ${postalCode} ${city}`)&&<p className="text-sm font-medium">{sectorFromAddress(`${street}, ${postalCode} ${city}`)?.name}</p>}
    </section>
    {presetSlot&&draft.starts&&<Button variant="medical" type="button" disabled={busy||(needsPatientAddress(draft.location)&&!addressComplete({street,postalCode,city}))} onClick={()=>{syncAddressToDraft();setStep(3);}}>Continuer vers la confirmation ({new Date(`${draft.starts}:00`).toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit'})} · {draft.practitioner})</Button>}
    <Field label="À partir du (facultatif)"><input className="input" type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)}/></Field>
    <Button variant={presetSlot?'medicalOutline':'medical'} type="button" disabled={busy||(!allowAdmin&&!target)||(needsPatientAddress(draft.location)&&!addressComplete({street,postalCode,city}))} onClick={()=>{syncAddressToDraft();void propose();}}>{own?'Mes premières disponibilités':target?`Prochaines disponibilités · ${target==='lucie'?'Lucie':target==='sophie'?'Sophie':'Peggy'}`:allowAdmin?'Premières disponibilités · toute l’équipe':'Mes premières disponibilités'}</Button>
    {force&&allowAdmin&&<Button variant="medicalOutline" type="button" onClick={()=>{syncAddressToDraft();setStep(3);}}>Encoder directement date, heure et praticienne</Button>}
   </>}
   {!bookingId&&step===2&&<><h3>Choisir un créneau</h3><Button type="button" variant="medicalOutline" onClick={()=>setStep(1)}>Retour au lieu</Button><TeamSlotBrowser from={browseFrom} initialDate={firstSlotDate} practitioner={target??undefined} location={draft.location} postalCode={postalCode} onChoose={c=>{chooseAlternative(c);setStep(3);}} /></>}
  {bookingId&&focusSection&&<p className="rdv-focus-banner">{focusSection==='datetime'?'Modifier la date et l’heure du rendez-vous':focusSection==='practitioner'?'Modifier la praticienne du rendez-vous':'Modifier le lieu et l’adresse du rendez-vous'}</p>}
  {bookingId&&focusSection==='address'&&draft.location==='cabinet'&&<p className="text-xs text-muted-foreground">Ce rendez-vous est prévu au cabinet. Choisissez « Domicile » ci-dessous pour saisir ou modifier l’adresse du patient.</p>}
  {bookingId&&<Field label="Lieu"><select ref={locationRef} className="input" value={draft.location} onChange={e=>setDraft({...draft,location:e.target.value==='domicile'?'domicile':'cabinet'})}><option value="cabinet">Cabinet</option><option value="domicile">Domicile</option></select></Field>}
   {(!!bookingId || step===3)&&<>{bookingId&&<Field label="Praticienne"><select ref={practitionerRef} className="input" value={draft.practitioner} onChange={e=>{const v=e.target.value;if(v==='Peggy'||v==='Lucie'||v==='Sophie')setDraft({...draft,practitioner:v});}}>{['Peggy','Lucie','Sophie'].map(n=><option key={n}>{n}</option>)}</select></Field>}{!bookingId&&patientReady&&<p className="font-semibold">{draft.lastName.toUpperCase()} {draft.firstName} · {draft.practitioner} · {draft.location==='domicile'?'À domicile':'Au cabinet'}</p>}{draft.location==='domicile'&&!(historical&&patientMode==='new')&&<><Field label="Adresse"><AddressSuggest inputRef={addressRef} ariaLabel="Adresse du rendez-vous" className="input" presets={knownAddresses} value={draft.address} onChange={address=>setDraft({...draft,address,sector:sectorFromAddress(address)?.slug??draft.sector})} onPick={a=>{const address=[a.street,`${a.postalCode} ${a.city}`.trim()].filter(Boolean).join(', ');setPostalCode(a.postalCode);setCity(a.city);setDraft(d=>({...d,address,sector:sectorFromAddress(address)?.slug??d.sector}));}}/></Field><Field label="Code postal"><input className="input" inputMode="numeric" maxLength={4} value={draft.address.match(/\b[1-9]\d{3}\b/)?.[0]??''} onChange={e=>{const code=e.target.value;setDraft(previous=>{const address=/\b[1-9]\d{3}\b/.test(previous.address)?previous.address.replace(/\b[1-9]\d{3}\b/,code):`${previous.address}, ${code}`.replace(/,\s*,/,',');return {...previous,address,sector:sectorFromAddress(address)?.slug??previous.sector};});}}/></Field><Field label="Précisions d’accès (stationnement, étage, digicode…)"><textarea className="input" rows={2} maxLength={500} value={draft.accessNotes} onChange={e=>setDraft({...draft,accessNotes:e.target.value})}/></Field></>}<Field label="Date et heure"><input ref={dateTimeRef} className="input" type="datetime-local" disabled={cancelled} required value={draft.starts} onChange={e=>setDraft({...draft,starts:e.target.value})}/></Field>{bookingId&&<>{([['firstName','Prénom','text'],['lastName','Nom','text'],['birthDate','Date de naissance','date'],['phone','Téléphone','tel'],['email','E-mail','email']] as const).map(([key,label,type])=><Field key={key} label={label}><input className="input" type={type} required={key!=='email'&&key!=='phone'} value={draft[key]} onChange={e=>{const value=e.target.value;setDraft({...draft,[key]:value});setNextStart(null);}}/></Field>)}<Field label="Autres adresses e-mail (facultatif)"><input className="input" type="text" inputMode="email" placeholder="ex. fille@exemple.be, fils@exemple.be" value={draft.extraEmails} onChange={e=>setDraft({...draft,extraEmails:e.target.value})}/><span className="text-sm text-muted-foreground">Séparez les adresses par une virgule. Chacune reçoit la confirmation.</span></Field><Field label="Référence : comment nous a-t-il connus ? (facultatif)"><select className="input" value={draft.referral} onChange={e=>{const v=referralOptions.find(o=>o===e.target.value)??'';setDraft({...draft,referral:v});}}><option value="">Non précisé</option>{referralOptions.map(o=><option key={o} value={o}>{o==='Autre'?'Autre (précisez)':o}</option>)}</select></Field>{draft.referral==='Autre'&&<Field label="Précisez"><input className="input" maxLength={200} value={draft.referralOther} onChange={e=>setDraft({...draft,referralOther:e.target.value})}/></Field>}</>}{bookingId&&!readOnly&&(hasAppointmentChanges||cancelArmed)&&<div className="rdv-change-reason"><ChangeReasonPicker label={cancelArmed?'Raison de l’annulation':'Raison du changement'} reasons={TEAM_CHANGE_REASONS} onChange={setChangeReason}/></div>}{!bookingId&&!historical&&<Button variant="medicalOutline" type="button" onClick={()=>setStep(presetSlot?1:2)}>{presetSlot?'Retour à la fiche patient':'Retour aux créneaux'}</Button>}{!readOnly&&<Button variant="medical" className="action-save-appointment" type="submit" disabled={busy||(!bookingId&&!patientReady)||Boolean(bookingId&&!hasAppointmentChanges)}>{bookingId?'Enregistrer la modification':'Enregistrer le rendez-vous'}</Button>}{bookingId&&!readOnly&&!cancelled&&!cancelArmed&&<Button variant="medicalOutline" className="rdv-cancel-arm" disabled={busy} type="button" onClick={()=>{setCancelArmed(true);setMessage('Choisissez la raison puis confirmez l’annulation.');}}>Annuler le rdv</Button>}{bookingId&&!readOnly&&!cancelled&&cancelArmed&&<div className="rdv-cancel-confirm"><p><strong>Annulation demandée.</strong> Le rendez-vous restera en gris, son créneau sera libéré et son dossier sera conservé.</p><Button variant="medicalOutline" disabled={busy||!changeReason.trim()} type="button" onClick={()=>void submit('cancel')}>{busy?'Annulation…':'Confirmer l’annulation'}</Button><Button variant="medicalOutline" disabled={busy||!changeReason.trim()} type="button" onClick={()=>void submit('cancel',true)}>Annuler et reporter à une autre date</Button><Button variant="ghost" disabled={busy} type="button" onClick={()=>setCancelArmed(false)}>Revenir à la modification</Button></div>}</>}
  {bookingId&&!readOnly&&!cancelled&&<BookingTransferPanel bookingId={bookingId} showCancelDuplicate={cancelArmed||changeReason==='Doublon'} onDone={({cancelledSource,summary})=>{setMessage(summary);if(cancelledSource){setCancelled(true);setCancelArmed(false);}onSaved({starts:draft.starts,practitioner:draft.practitioner});}}/>}
  {onClose&&!(patientMode==='new'&&!patientReady&&!bookingId&&!patient&&step===1)&&<Button type="button" variant="medicalOutline" onClick={onClose}>Fermer</Button>}
  </fieldset></form>}
  {bookingId&&allowAdmin&&<TeamPurgeBooking bookingId={bookingId} adminView={allowAdmin} onDone={()=>onSaved()}/>}
  {message&&<p role="status">{message}</p>}
  <Dialog open={Boolean(confirmation)} onOpenChange={open=>{if(!open)acknowledge();}}><DialogContent className="patient-calendar-dialog"><DialogTitle>Modifications enregistrées</DialogTitle><DialogDescription>{draft.lastName.toUpperCase()} {draft.firstName}</DialogDescription><p className="whitespace-pre-line">{confirmation}</p><p className="text-sm text-muted-foreground">{message.replace(confirmation,'').trim()}</p><Button variant="medical" type="button" onClick={acknowledge}>Bien reçu</Button></DialogContent></Dialog>
  {reschedule&&<div className="grid gap-2 rounded-md border border-border p-3"><h3>Reporter · {reschedule.practitioner}</h3><TeamAppointmentEditor patient={reschedule} initialPractitioner={reschedule.practitioner} onlyPractitioner={reschedule.practitioner.toLowerCase() as 'peggy'|'lucie'|'sophie'} adminView={adminView} autoPropose onSaved={onSaved}/></div>}
  {!bookingId&&created&&<Button variant="medical" type="button" onClick={()=>{setCreated(false);setMessage('');setChoices([]);setDraft(d=>({...d,starts:''}));setStep(1);setOpen(true);}}>Prendre un autre rdv</Button>}
  {searchingAlternatives&&<p role="status">Recherche des prochaines disponibilités…</p>}
  {alternatives.map(c=><Button key={`${c.start}-${c.practitioner}`} variant="medicalOutline" onClick={()=>chooseAlternative(c)}>{new Date(c.start).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})} · {c.practitioner==='lucie'?'Lucie':c.practitioner==='sophie'?'Sophie':'Peggy'}</Button>)}
 </div>;
}