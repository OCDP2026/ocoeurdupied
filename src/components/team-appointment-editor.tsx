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
import { useEffect,useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { appointmentFields, appointmentDraft } from '@/lib/team-appointment-fields';
import { resendTeamAppointmentEmail } from '@/lib/team-appointments.functions';
import { useServerFn } from '@tanstack/react-start';
import { Button } from './ui/button';
import { navigationLinks } from '@/lib/navigation-links';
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
import { saveTeamAppointment } from '@/lib/team-appointments.functions';
import { sectorFromAddress }  from '@/lib/home-sectors';
import { brusselsToUtc,timeToMinutes } from '@/lib/booking-rules';
import { getAnamnesis, saveAnamnesis } from '@/lib/anamnesis.functions';
import { newPatient, type Patient } from '@/lib/anamnesis/model';
import { IdentityStep } from './anamnesis/steps';
import { mergePatientDraft } from '@/lib/patient-dossier-draft';
import { storeClinicalPhotos } from '@/lib/clinical-photos';
export function TeamAppointmentEditor({bookingId,onSaved,readOnly=false,initialStart,initialPractitioner,initialLocation,initialPostalCode,initialCity,presetSlot=false,patient,identity,onlyPractitioner,autoPropose,initiallyOpen=false,adminView=false}:{identity?:Patient;patient?:{firstName:string;lastName:string;birthDate:string;phone:string;email:string;address:string;location?:'cabinet'|'domicile'};bookingId?:string;onSaved:(info?:{starts:string;practitioner:string})=>void;readOnly?:boolean;initialStart?:string|undefined;initialPractitioner?:'Peggy'|'Lucie'|'Sophie'|undefined;initialLocation?:'cabinet'|'domicile'|undefined;initialPostalCode?:string|undefined;initialCity?:string|undefined;presetSlot?:boolean;onlyPractitioner?:'peggy'|'lucie'|'sophie';autoPropose?:boolean;initiallyOpen?:boolean;adminView?:boolean}){
 const readIdentity=useServerFn(getAnamnesis),saveIdentity=useServerFn(saveAnamnesis);
 const parsed=patient?.address.match(/^(.*?),\s*([1-9]\d{3})\s+(.+)$/);
 const [step,setStep]=useState(1),[street,setStreet]=useState(parsed?.[1]??''),[postalCode,setPostalCode]=useState(parsed?.[2]??initialPostalCode??''),[city,setCity]=useState(parsed?.[3]??initialCity??'');
 const [pickedBookingId,setPickedBookingId]=useState('');
 const fetchSlots=useServerFn(getSlots); const [,setChoices]=useState<{start:number;practitioner:'peggy'|'lucie'|'sophie'}[]>([]);
 const resend=useServerFn(resendTeamAppointmentEmail); const [loading,setLoading]=useState(!!bookingId),[loadError,setLoadError]=useState(false),[cancelled,setCancelled]=useState(false); const save=useServerFn(saveTeamAppointment);const [open,setOpen]=useState(initiallyOpen||!!bookingId||!!initialStart||!!patient),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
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
 const [draft,setDraft]=useState({practitioner:(initialPractitioner??'Peggy') as 'Peggy'|'Lucie'|'Sophie',location:(patient?.location??initialLocation??'cabinet') as 'cabinet'|'domicile',starts:initialStart??'',firstName:patient?.firstName??'',lastName:patient?.lastName??'',birthDate:patient?.birthDate??'',phone:patient?.phone??'',email:patient?.email??'',address:patient?.address??'',sector:initialPostalCode?sectorFromAddress(initialPostalCode)?.slug??'':'',accessNotes:identity?.adresseInfo??'',extraEmails:'',referral:identity?.referral||TEAM_DEFAULT_REFERRAL as (typeof referralOptions)[number]|'',referralOther:''});
 const target=availabilityPractitioner(allowAdmin,own,onlyPractitioner);
 const [patientMode,setPatientMode]=useState<'known'|'new'>('known'),[patientReady,setPatientReady]=useState(!!patient);
 const [newIdentity,setNewIdentity]=useState(()=>newPatient());
 const [patientSavedId,setPatientSavedId]=useState(''),[savingPatient,setSavingPatient]=useState(false),[patientSaveMsg,setPatientSaveMsg]=useState('');
 const [matches,setMatches]=useState<ExistingPatient[]>([]);
 const registerPatient=async()=>{setSavingPatient(true);setPatientSaveMsg('');try{if(!patientSavedId){const existing=await findExistingPatient(newIdentity);if(existing.length)throw new PatientExistsError(existing);}const addressError=patientAddressError(newIdentity);if(addressError){setPatientSaveMsg(addressError);setAddressAlert(addressError);return;}const id=await saveTeamPatient(newIdentity,draft.practitioner,patientSavedId||undefined);setPatientSavedId(id);setPatientSaveMsg('Fiche patient enregistrée dans Patients, même sans rendez-vous.');}catch(e){if(e instanceof PatientExistsError)setMatches(e.matches);else setPatientSaveMsg(e instanceof Error?e.message:'La fiche n’a pas pu être enregistrée. Réessayez.');}finally{setSavingPatient(false);}};
 const setPatientField=<K extends keyof Patient>(key:K,value:Patient[K])=>{setNewIdentity(p=>({...p,[key]:value}));setPatientReady(false);};
 const [historical,setHistorical]=useState(false),[reschedule,setReschedule]=useState<null|{firstName:string;lastName:string;birthDate:string;phone:string;email:string;address:string;location:'cabinet'|'domicile';practitioner:'Peggy'|'Lucie'|'Sophie'}>(null);
 const search=useServerFn(searchKnownPatients);const [query,setQuery]=useState(''),[found,setFound]=useState<{id:string;first_name:string;last_name:string;birth_date:string}[]>([]);
 async function findPatients(){setMessage('');try{const rows=await search({data:{query}});const seen=new Set<string>();setFound(rows.filter(r=>allowAdmin||!target||r.practitioner.toLowerCase()===target).filter(r=>{const k=`${r.last_name.toLowerCase()}|${r.first_name.toLowerCase()}|${r.birth_date}`;if(seen.has(k))return false;seen.add(k);return true;}).slice(0,10));if(!rows.length)setMessage('Aucun patient trouvé.');}catch(e){setMessage(e instanceof Error?e.message:'Recherche impossible.');}}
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
  const m=fullAddress.match(/^(.*?),\s*([1-9]\d{3})\s+(.+)$/);
  const home=presetSlot?draft.location==='domicile':knownPatientLocation(d.location)==='domicile';
  setFound([]);setQuery('');setPickedBookingId(id);setPatientSavedId('');
  const nextStreet=m?.[1]??fullAddress;const nextCp=m?.[2]??initialPostalCode??'';const nextCity=m?.[3]??initialCity??'';
  const assembled=nextStreet&&nextCp&&nextCity?`${nextStreet}, ${nextCp} ${nextCity}`:fullAddress;
  setStreet(nextStreet);setPostalCode(nextCp);setCity(nextCity);
  setDraft(prev=>({...prev,firstName:d.firstName,lastName:d.lastName,birthDate:d.birthDate,phone:d.phone,email:d.email,extraEmails:d.extraEmails,address:assembled,sector:sectorFromAddress(assembled)?.slug??d.sector,accessNotes,referral:d.referral||prev.referral,referralOther:d.referralOther,location:home?'domicile':'cabinet'}));
  setPatientReady(true);
  if(historical)setStep(3);
 }
 useEffect(()=>{if(!bookingId)return;let active=true;setLoading(true);setLoadError(false);void Promise.resolve(supabase.from('bookings').select(appointmentFields).eq('id',bookingId).single()).then(({data,error})=>{if(!active)return;if(error||!data){setMessage('Rendez-vous inaccessible.');setLoadError(true);}else{setDraft(appointmentDraft(data));setCancelled(data.status==='cancelled');}setLoading(false);}).catch(()=>{if(active){setLoading(false);setLoadError(true);setMessage('Chargement interrompu.');}});return()=>{active=false;};},[bookingId]);
 async function sendAgain(){if(!bookingId)return;setBusy(true);setMessage('');try{const result=await resend({data:{bookingId}});setMessage(result.sent?'E-mail envoyé à l’adresse enregistrée du patient.':result.reason==='recipient_suppressed'?'Cette adresse ne peut plus recevoir nos e-mails.':'L’e-mail n’a pas pu être envoyé. Réessayez plus tard.');}catch(e){setMessage(e instanceof Error?e.message:'E-mail non envoyé.');}finally{setBusy(false);}}
 async function propose(over?:{location:'cabinet'|'domicile';postalCode:string}){if(!allowAdmin&&!target){setMessage('Identification de la praticienne en cours. Réessayez dans un instant.');return;}const location=over?.location??draft.location,code=over?over.postalCode:postalCode;setBusy(true);setMessage('');try{const from=fromDate?Math.max(Date.now(),new Date(`${fromDate}T00:00:00`).getTime()):initialStart?Math.max(Date.now(),new Date(initialStart).getTime()):Date.now();const found=await firstAvailable(teamDateRange(from).map(d=>d.date),from-1,async date=>{const r=await fetchSlots({data:{date,practitioner:target,location,postalCode:code}});if(r.error)throw new Error(r.error);return r.choices;});if(found){const r=await fetchSlots({data:{date:found.date,practitioner:target,location,postalCode:code}});setChoices(r.choices.filter(c=>c.start>=from));setBrowseFrom(from);setFirstSlotDate(found.date);setStep(2);}else setMessage('Aucune disponibilité vérifiée.');}catch{setMessage('Disponibilités indisponibles pour le moment.');}finally{setBusy(false);}}
 useEffect(()=>{if(autoPropose&&patient)void propose({location:patient.location??'cabinet',postalCode:parsed?.[2]??''});},[]);// eslint-disable-line react-hooks/exhaustive-deps
 async function submit(action:'save'|'cancel',thenReschedule=false){
  if(action==='cancel'&&!window.confirm(thenReschedule?'Annuler ce rendez-vous (il passera en gris) puis choisir une nouvelle date ?':'Annuler ce rendez-vous ? Son dossier et ses documents seront conservés.'))return;
  if(bookingId&&!changeReason.trim()){setMessage('Choisissez une raison (avec « Autre », précisez-la).');return;}
  setBusy(true);setMessage('');try{const [day,hour]=draft.starts.split('T');if(!day||!hour)throw new Error('Date et heure requises.');const result=await save({data:{...draft,changeReason:bookingId?changeReason:'Nouveau rendez-vous',starts:new Date(brusselsToUtc(day,timeToMinutes(hour))).toISOString(),action,...(force&&allowAdmin?{force:true}:{}),...(historical&&allowAdmin&&!bookingId?{historical:true}:{}),referral:draft.referral||undefined,...(silent&&allowAdmin?{skipPatientEmail:true}:{}),...(bookingId?{bookingId}:{})}});if(!result.ok){if(force){setMessage(result.error??'Refusé.');return;}setMessage(result.error??'Ce créneau n’est plus disponible.');if(action==='save'&&/créneau|horaire|disponible/i.test(result.error??'')){setBusy(false);setSearchingAlternatives(true);try{const after=Math.max(Date.now(),brusselsToUtc(day,timeToMinutes(hour)));const code=postalCode||draft.address.match(/\b[1-9]\d{3}\b/)?.[0];const found=await nextAlternatives(upcomingDates(after,90).map(d=>d.date),after,async date=>{const r=await fetchSlots({data:{date,practitioner:target,location:draft.location,postalCode:code}});if(r.error)throw new Error(r.error);return r.choices;});setAlternatives(found);if(!found.length)setMessage('Ce créneau n’est plus disponible. Aucune alternative vérifiée pour le moment.');}catch{setMessage('Ce créneau n’est plus disponible. Les alternatives ne peuvent pas être vérifiées pour le moment.');}finally{setSearchingAlternatives(false);}}return;}setNextStart(null);if(action==='cancel'){setCancelled(true);if(thenReschedule)setReschedule({firstName:draft.firstName,lastName:draft.lastName,birthDate:draft.birthDate,phone:draft.phone,email:draft.email,address:draft.address,location:draft.location,practitioner:draft.practitioner});}if(!bookingId&&action==='save')setCreated(true);setMessage((action==='cancel'?'Rendez-vous annulé ; dossier conservé.':'Rendez-vous enregistré.')+('historical' in result&&result.historical?' Prise en charge passée ajoutée (sans agenda Google ni e-mail) ; marquez-la réalisée dans Facturation.':result.emailSkipped?' Aucun e-mail envoyé au patient.':result.emailSent?' E-mail envoyé.':' E-mail non envoyé : utilisez le bouton de renvoi.'));onSaved({starts:draft.starts,practitioner:draft.practitioner});if(!bookingId&&action==='save'&&result.bookingId&&!historical){const identityToSave=identity??(patientSavedId||patientMode==='new'?{...newIdentity,adresse:street,cp:postalCode,commune:city,adresseInfo:draft.accessNotes}:undefined);if(identityToSave){try{const current=await readIdentity({data:{bookingId:result.bookingId}});if(!current.record)throw new Error('Fiche non disponible.');const dossier=current.record.dossier as unknown as Patient;await saveIdentity({data:{bookingId:result.bookingId,version:current.record.version,dossier:await storeClinicalPhotos(mergePatientDraft(dossier,identityToSave,draft),result.bookingId)}});}catch{setMessage('Rendez-vous enregistré, mais les informations complémentaires de la fiche n’ont pas pu être enregistrées. Réessayez depuis la fiche patient.');return;}}void navigate({to:'/anamnese/$bookingId',params:{bookingId:result.bookingId}});}}catch(e){setMessage(e instanceof Error?e.message:'Action interrompue.');}finally{setBusy(false);}
 }
 const syncAddressToDraft=()=>{
  const assembled=[street.trim(),[postalCode.trim(),city.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  setDraft(previous=>({...previous,address:assembled,sector:sectorFromAddress(assembled)?.slug??previous.sector}));
 };
 return <div className="team-appointment-editor grid gap-3">
  <PatientExistsAlert matches={matches} onClose={()=>setMatches([])} onResume={(id,p)=>{setNewIdentity(p);setPatientSavedId(id);setPatientMode("new");setPatientSaveMsg("Dossier existant repris, sans doublon.");}} />
  <PatientAddressAlert message={addressAlert} onClose={()=>setAddressAlert('')} />
  {loading&&<p role="status">Chargement du patient…</p>}
  {bookingId&&!loading&&!loadError&&<div className="flex flex-wrap gap-2"><Button variant="medical" asChild><Link to="/anamnese/$bookingId" params={{bookingId}}>Ouvrir l’anamnèse</Link></Button><Button variant="medical" disabled={busy} onClick={()=>void sendAgain()}>Renvoyer l’e-mail du rendez-vous</Button></div>}
  {!bookingId&&!initialStart&&!patient&&!initiallyOpen&&<Button variant="medicalOutline" onClick={()=>setOpen(!open)}>Prendre rendez-vous</Button>}
  {!bookingId&&presetSlot&&draft.starts&&<div className="slot-practitioner rounded-md border p-3 text-sm font-semibold" data-tone={draft.practitioner.toLowerCase()}>Créneau présélectionné : {new Date(`${draft.starts}:00`).toLocaleString('fr-BE',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})} · {draft.practitioner} ({draft.location==='domicile'?'À domicile':'Au cabinet'})</div>}
  {draft.starts&&step===3&&!presetSlot&&<p className="font-semibold">Nouveau rendez-vous · {new Date(`${draft.starts}:00`).toLocaleString('fr-BE',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}</p>}
  {open&&!loading&&!loadError&&<form className="grid gap-3" onSubmit={e=>{e.preventDefault();void submit('save');}}><fieldset disabled={busy||readOnly||cancelled}>
   {allowAdmin&&!readOnly&&!cancelled&&<label className="flex items-start gap-2 rounded-md border border-border bg-muted p-3 text-sm"><input type="checkbox" checked={silent} onChange={e=>setSilent(e.target.checked)}/><span><strong>Ne pas envoyer d’e-mail au patient (admin)</strong> — pour encoder une reprise, une annulation ou un report sans prévenir le patient. L’équipe reçoit toujours son alerte.</span></label>}
   {allowAdmin&&!readOnly&&!cancelled&&<label className="flex items-start gap-2 rounded-md border border-border bg-muted p-3 text-sm"><input type="checkbox" checked={force} onChange={e=>setForce(e.target.checked)}/><span><strong>Encodage forcé (admin)</strong> — pour reprendre un rendez-vous déjà planifié hors zones ou hors horaires. Temporairement, un chevauchement avec un autre rendez-vous de la praticienne est permis ; le fauteuil du cabinet reste limité à un patient.</span></label>}
   {allowAdmin&&!bookingId&&!readOnly&&<label className="flex items-start gap-2 rounded-md border border-border bg-muted p-3 text-sm"><input type="checkbox" checked={historical} onChange={e=>{setHistorical(e.target.checked);setStep(e.target.checked?3:1);setDraft(d=>({...d,starts:''}));}}/><span><strong>Prise en charge passée (admin)</strong> — encoder un soin déjà réalisé depuis le 01.01.2025, pour la facturation. Pas d’agenda Google, pas d’e-mail.</span></label>}
   {!bookingId&&!patient&&(step===1||historical)&&<section className="grid gap-3">
    <div className="grid grid-cols-2 gap-2" aria-label="Choix du patient">
     <Button type="button" className="h-auto min-h-12 whitespace-normal" variant={patientMode==='known'?'medical':'medicalOutline'} aria-pressed={patientMode==='known'} onClick={()=>{setPatientMode('known');setPatientReady(false);}}>Patient déjà connu</Button>
     <Button type="button" className="h-auto min-h-12 whitespace-normal" variant={patientMode==='new'?'medical':'medicalOutline'} aria-pressed={patientMode==='new'} onClick={()=>{setPatientMode('new');setPatientReady(false);setFound([]);}}>Créer Nouveau Patient</Button>
    </div>
    {patientMode==='known'?<div className="grid gap-2">
     <Field label="Patient déjà connu ? Nom, prénom ou date de naissance"><div className="flex gap-2"><input className="input" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(query.trim().length>=2)void findPatients();}}}/><Button type="button" variant="medicalOutline" size="icon" aria-label="Rechercher" disabled={query.trim().length<2} onClick={()=>void findPatients()}><Search /></Button></div></Field>
     {found.map(f=><Button key={f.id} type="button" variant="medicalOutline" onClick={()=>void pickPatient(f.id)}>{f.last_name.toUpperCase()} {f.first_name} · {new Date(`${f.birth_date}T12:00:00`).toLocaleDateString('fr-BE')}</Button>)}
    </div>:<><IdentityStep p={newIdentity} set={setPatientField}/><Button type="button" variant="medical" className="action-save-patient" disabled={savingPatient||!newIdentity.nom.trim()||!newIdentity.prenom.trim()||!newIdentity.naissance} onClick={()=>void registerPatient()}>{patientSavedId?'Patient enregistré ✓ (enregistrer les modifications)':'Enregistrer patient'}</Button>{patientSaveMsg&&<p role="status" className="text-sm font-semibold">{patientSaveMsg}</p>}{patientSavedId&&<Button type="button" variant="medical" disabled={!newIdentity.nom.trim()||!newIdentity.prenom.trim()||!newIdentity.naissance||!newIdentity.tel.trim()||!newIdentity.email.trim()} onClick={()=>{const cp=newIdentity.cp??initialPostalCode??'';const commune=newIdentity.commune??initialCity??'';const addr=[newIdentity.adresse,`${cp} ${commune}`.trim()].filter(Boolean).join(', ');setStreet(newIdentity.adresse);setPostalCode(cp);setCity(commune);setDraft(d=>({...d,address:addr,sector:sectorFromAddress(addr)?.slug??d.sector,accessNotes:newIdentity.adresseInfo??'',firstName:newIdentity.prenom,lastName:newIdentity.nom,birthDate:newIdentity.naissance,phone:newIdentity.tel,email:newIdentity.email,referral:referralOptions.find(r=>r===newIdentity.referral)??d.referral,referralOther:newIdentity.referralOther??''}));setPatientReady(true);setPatientMode('known');setMessage('');if(presetSlot&&draft.starts){setStep(3);}else{document.getElementById('appointment-location')?.scrollIntoView({block:'center',behavior:'smooth'});}}}>{presetSlot?'Continuer avec ce créneau':'Continuer vers date et heure'}</Button>}</>}
   </section>}
   {!bookingId&&step===1&&patientReady&&<>
    <section className="patient-prefill-card grid gap-2 rounded-md border border-border bg-secondary/40 p-3" aria-label="Fiche patient pré-remplie">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <strong>Fiche dossier patient · {draft.lastName.toUpperCase()} {draft.firstName}</strong>
      {pickedBookingId&&<Button type="button" variant="medicalOutline" size="sm" asChild><Link to="/anamnese/$bookingId" params={{bookingId:pickedBookingId}}>Ouvrir le dossier complet</Link></Button>}
     </div>
     <p className="text-sm text-muted-foreground">
      {draft.birthDate?`Né(e) le ${new Date(`${draft.birthDate}T12:00:00`).toLocaleDateString('fr-BE')}`:''}{draft.phone?` · ${draft.phone}`:''}{draft.email?` · ${draft.email}`:''}
     </p>
     <p className="text-xs font-medium text-muted-foreground">Adresse de prise en charge habituelle (modifiable si besoin) :</p>
     <Field label="Rue et numéro"><AddressSuggest className="input" value={street} onChange={setStreet} onPick={a=>{setStreet(a.street);setPostalCode(a.postalCode);setCity(a.city);}}/></Field>
     <div className="grid grid-cols-[7rem_1fr] gap-2">
      <Field label="Code postal"><input className="input" inputMode="numeric" maxLength={4} value={postalCode} onChange={e=>{const cp=e.target.value.replace(/\D/g,'');setPostalCode(cp);const c=citiesForPostalCode(cp);if(c.length)setCity(c[0]??'');}}/></Field>
      <Field label="Commune"><input className="input" list="editor-communes" value={city} onChange={e=>setCity(e.target.value)}/><datalist id="editor-communes">{citiesForPostalCode(postalCode).map(c=><option key={c} value={c}/>)}</datalist></Field>
     </div>
     <Field label="Précisions d’accès (stationnement, étage, digicode…)"><textarea className="input" rows={2} maxLength={500} value={draft.accessNotes} onChange={e=>setDraft({...draft,accessNotes:e.target.value})}/></Field>
     {sectorFromAddress(`${street}, ${postalCode} ${city}`)&&<p className="text-sm font-medium">{sectorFromAddress(`${street}, ${postalCode} ${city}`)?.name}</p>}
    </section>
    <div id="appointment-location" className="flex flex-wrap gap-2" aria-label="Lieu du rendez-vous">{(['cabinet','domicile'] as const).map(location=><Button key={location} type="button" variant={draft.location===location?'medical':'medicalOutline'} aria-pressed={draft.location===location} onClick={()=>{setDraft(previous=>({...previous,location}));setChoices([]);setMessage('');}}>{location==='cabinet'?'Au cabinet':'À domicile'}</Button>)}</div>
    {needsPatientAddress(draft.location)&&<p className="text-sm">Soin à domicile : 60 €. Les frais de parking éventuels sont à la charge du patient.</p>}
    {presetSlot&&draft.starts&&<Button variant="medical" type="button" disabled={busy||(needsPatientAddress(draft.location)&&!addressComplete({street,postalCode,city}))} onClick={()=>{syncAddressToDraft();setStep(3);}}>Continuer vers la confirmation ({new Date(`${draft.starts}:00`).toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit'})} · {draft.practitioner})</Button>}
    <Field label="À partir du (facultatif)"><input className="input" type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)}/></Field>
    <Button variant={presetSlot?'medicalOutline':'medical'} type="button" disabled={busy||(!allowAdmin&&!target)||(needsPatientAddress(draft.location)&&!addressComplete({street,postalCode,city}))} onClick={()=>{syncAddressToDraft();void propose();}}>{own?'Mes premières disponibilités':target?`Prochaines disponibilités · ${target==='lucie'?'Lucie':target==='sophie'?'Sophie':'Peggy'}`:allowAdmin?'Premières disponibilités · toute l’équipe':'Mes premières disponibilités'}</Button>
    {force&&allowAdmin&&<Button variant="medicalOutline" type="button" onClick={()=>{syncAddressToDraft();setStep(3);}}>Encoder directement date, heure et praticienne</Button>}
   </>}
   {!bookingId&&step===2&&<><h3>Choisir un créneau</h3><Button type="button" variant="medicalOutline" onClick={()=>setStep(1)}>Retour au lieu</Button><TeamSlotBrowser from={browseFrom} initialDate={firstSlotDate} practitioner={target??undefined} location={draft.location} postalCode={postalCode} onChoose={c=>{chooseAlternative(c);setStep(3);}} /></>}
   {(bookingId||historical)&&<Field label="Lieu"><select className="input" value={draft.location} onChange={e=>setDraft({...draft,location:e.target.value==='domicile'?'domicile':'cabinet'})}><option value="cabinet">Cabinet</option><option value="domicile">Domicile</option></select></Field>}
   {(!!bookingId || step===3)&&<><Field label="Praticienne"><select className="input"  value={draft.practitioner} onChange={e=>{const v=e.target.value;if(v==='Peggy'||v==='Lucie'||v==='Sophie')setDraft({...draft,practitioner:v});}}>{['Peggy','Lucie','Sophie'].filter(n=>allowAdmin||n.toLowerCase()===target).map(n=><option key={n}>{n}</option>)}</select></Field>{draft.location==='domicile'&&<Field label="Adresse"><input className="input" value={draft.address} onChange={e=>setDraft({...draft,address:e.target.value,sector:sectorFromAddress(e.target.value)?.slug??draft.sector})}/></Field>}{draft.location==='domicile'&&(!!bookingId||step===3)&&<><Field label="Code postal"><input className="input" inputMode="numeric" maxLength={4} value={draft.address.match(/\b[1-9]\d{3}\b/)?.[0]??''} onChange={e=>{const code=e.target.value;setDraft(previous=>{const address=/\b[1-9]\d{3}\b/.test(previous.address)?previous.address.replace(/\b[1-9]\d{3}\b/,code):`${previous.address}, ${code}`.replace(/,\s*,/,',');return {...previous,address,sector:sectorFromAddress(address)?.slug??previous.sector};});}}/></Field><Field label="Précisions d’accès (stationnement, étage, digicode…)"><textarea className="input" rows={2} maxLength={500} value={draft.accessNotes} onChange={e=>setDraft({...draft,accessNotes:e.target.value})}/></Field></>}{draft.location==='domicile'&&draft.address.trim().length>5&&<div className="flex flex-wrap gap-2"><Button variant="medical" asChild><a href={navigationLinks(draft.address).googleMaps} target="_blank" rel="noopener noreferrer">Google Maps</a></Button><Button variant="medical" asChild><a href={navigationLinks(draft.address).waze} target="_blank" rel="noopener noreferrer">Waze</a></Button></div>}<Field label="Date et heure"><input className="input" type="datetime-local" required value={draft.starts} onChange={e=>setDraft({...draft,starts:e.target.value})}/></Field>{([['firstName','Prénom','text'],['lastName','Nom','text'],['birthDate','Date de naissance','date'],['phone','Téléphone','tel'],['email','E-mail','email']] as const).map(([key,label,type])=><Field key={key} label={label}><input className="input" type={type} required value={draft[key]} onChange={e=>{const value=e.target.value;setDraft({...draft,[key]:value});setNextStart(null);}}/></Field>)}<Field label="Autres adresses e-mail (facultatif)"><input className="input" type="text" inputMode="email" placeholder="ex. fille@exemple.be, fils@exemple.be" value={draft.extraEmails} onChange={e=>setDraft({...draft,extraEmails:e.target.value})}/><span className="text-sm text-muted-foreground">Séparez les adresses par une virgule. Chacune reçoit la confirmation.</span></Field><Field label="Référence : comment nous a-t-il connus ? (facultatif)"><select className="input" value={draft.referral} onChange={e=>{const v=referralOptions.find(o=>o===e.target.value)??'';setDraft({...draft,referral:v});}}><option value="">Non précisé</option>{referralOptions.map(o=><option key={o} value={o}>{o==='Autre'?'Autre (précisez)':o}</option>)}</select></Field>{draft.referral==='Autre'&&<Field label="Précisez"><input className="input" maxLength={200} value={draft.referralOther} onChange={e=>setDraft({...draft,referralOther:e.target.value})}/></Field>}{bookingId&&!readOnly&&!cancelled&&<ChangeReasonPicker label="Raison du changement ou de l’annulation" reasons={TEAM_CHANGE_REASONS} onChange={setChangeReason}/>}{!bookingId&&!historical&&<Button variant="medicalOutline" type="button" onClick={()=>setStep(presetSlot?1:2)}>{presetSlot?'Retour à la fiche patient':'Retour aux créneaux'}</Button>}{!readOnly&&!cancelled&&<Button variant="medical" type="submit" disabled={busy}>Enregistrer le rendez-vous</Button>}{bookingId&&!readOnly&&!cancelled&&<Button variant="medicalOutline" disabled={busy} type="button" onClick={()=>void submit('cancel')}>Annuler le rendez-vous</Button>}{bookingId&&!readOnly&&!cancelled&&<Button variant="medical" disabled={busy} type="button" onClick={()=>void submit('cancel',true)}>Annuler et reporter à une autre date</Button>}</>}
  </fieldset></form>}
  {bookingId&&allowAdmin&&<TeamPurgeBooking bookingId={bookingId} adminView={allowAdmin} onDone={()=>onSaved()}/>}
  {message&&<p role="status">{message}</p>}
  {reschedule&&<div className="grid gap-2 rounded-md border border-border p-3"><h3>Reporter · {reschedule.practitioner}</h3><TeamAppointmentEditor patient={reschedule} initialPractitioner={reschedule.practitioner} onlyPractitioner={reschedule.practitioner.toLowerCase() as 'peggy'|'lucie'|'sophie'} adminView={adminView} autoPropose onSaved={onSaved}/></div>}
  {!bookingId&&created&&<Button variant="medical" type="button" onClick={()=>{setCreated(false);setMessage('');setChoices([]);setDraft(d=>({...d,starts:''}));setStep(1);setOpen(true);}}>Prendre un autre rdv</Button>}
  {searchingAlternatives&&<p role="status">Recherche des prochaines disponibilités…</p>}
  {alternatives.map(c=><Button key={`${c.start}-${c.practitioner}`} variant="medicalOutline" onClick={()=>chooseAlternative(c)}>{new Date(c.start).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})} · {c.practitioner==='lucie'?'Lucie':c.practitioner==='sophie'?'Sophie':'Peggy'}</Button>)}
 </div>;
}