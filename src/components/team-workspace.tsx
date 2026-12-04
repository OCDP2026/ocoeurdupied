import { useEffect,useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft,CalendarDays,Clock,Sun,Receipt,FolderHeart,Users,LogOut,Download,MapPin,Search,Plus,Upload } from 'lucide-react';
import { initialAgendaView,practitionerViewRows } from '@/lib/agenda-policy';
import { TeamAppointmentP3 } from './team-appointment-p3';
import { TeamLocalityAvailability, type LocalitySlotPick } from './team-locality-availability';
import { TeamAppointmentReminders } from './team-appointment-reminders';
import { TeamPatientCreate } from './team-patient-create';
import { AdminPatientDossiers } from './admin-patient-dossiers';
import { TeamPatientsWithoutBooking } from './team-patients-list';
import { savedFicheForEvent, type SavedFicheRef } from '@/lib/external-event-fiche';
import {TeamAgendaAlerts} from './team-agenda-alerts';
import { TimeTreeAgenda } from './timetree-agenda';
import { calendarDays, type CalendarView } from '@/lib/booking-flow';
import { getTeamPeriod } from '@/lib/team-workspace.functions';
import { searchTeamAppointments } from '@/lib/team-appointment-search.functions';
import { getTeamCalendarEvents, searchTeamCalendarEvents } from '@/lib/team-calendar.functions';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TeamAvailability } from './team-availability';
import { TeamBookings,BookingHistory } from './team-bookings';
import { exportTeamPdf } from '@/lib/team-exports';
import { techniques } from '@/lib/site-content';
import { cabinetPresentNames } from '@/lib/cabinet-priority';
import { TeamReview } from './team-review';
import { TeamAppointmentHistory } from './team-appointment-history';
import { TeamAppointmentEditor } from './team-appointment-editor';
import { TeamDocuments } from './team-documents';
import { LegacyDriveImport } from './legacy-drive-import';
import { TeamForcedList } from './team-forced-list';
import { AdminTimeTreeImport } from './admin-timetree-import';
import type { Window } from '@/lib/availability';
import { careOriginLabel, consolidateBookedCare, consolidatePatientEntries } from '@/lib/care-duplicates';
type Data=Awaited<ReturnType<typeof getTeamPeriod>>;
type Booking=Data['bookings'][number];
const localDay=(t:number)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date(t));
const time=(s:string)=>new Date(s).toLocaleTimeString('fr-BE',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit'});
const dayFr=(s:string)=>new Date(s).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'2-digit',year:'numeric'});
const bottomNavTabs=[
 {id:'agenda',label:'Agenda',icon:CalendarDays},
 {id:'dossiers',label:'Patients',icon:FolderHeart},
 {id:'horaires',label:'Mes disponibilités',icon:Sun},
 {id:'facturation',label:'Ma compta',icon:Receipt},
] as const;
export function TeamWorkspace({userId,children}:{userId:string;children?:React.ReactNode}) {
 const load=useServerFn(getTeamPeriod); const searchFn=useServerFn(searchTeamAppointments); const loadExternal=useServerFn(getTeamCalendarEvents); const [external,setExternal]=useState<Awaited<ReturnType<typeof getTeamCalendarEvents>>>({events:[],error:''}); const navigate=useNavigate(); const queryClient=useQueryClient();
 const [availabilityId,setAvailabilityId]=useState('');
 const [presetSlot,setPresetSlot]=useState<LocalitySlotPick|null>(null);
 const [savedPatientId,setSavedPatientId]=useState(''); const [externalFocusId,setExternalFocusId]=useState('');
 const searchCalendar=useServerFn(searchTeamCalendarEvents);
 const [calendarSearch,setCalendarSearch]=useState('');

 const openPatientAnamnesis=(bookingId:string)=>{void navigate({to:'/anamnese/$bookingId',params:{bookingId}});};
 const [start,setStart]=useState(localDay(Date.now())); const [data,setData]=useState<Data|null>(null); const [error,setError]=useState('');
 const [tab,setTab]=useState('agenda'); const [person,setPerson]=useState(''); const [sub,setSub]=useState('semaine'); const [search,setSearch]=useState('');
 useEffect(()=>{const timer=setTimeout(()=>setCalendarSearch(search.trim()),400);return()=>clearTimeout(timer);},[search]);
 const [review,setReview]=useState(false); const [view,setView]=useState<CalendarView>(initialAgendaView); const [practitionerView,setPractitionerView]=useState('');
 useEffect(()=>{ if(practitionerView) sessionStorage.setItem('ocdp-practitioner-view',practitionerView); else sessionStorage.removeItem('ocdp-practitioner-view'); },[practitionerView]);
 const [windows,setWindows]=useState<Window[]>([]); const [billingView,setBillingView]=useState<'documents'|'prestations'>('prestations');
 useEffect(()=>{const back=()=>{setTab('agenda');setReview(false);};window.addEventListener('ocdp-team-back',back);return()=>window.removeEventListener('ocdp-team-back',back);},[]);
 const calendarSearchQuery=useQuery({queryKey:['provider-patient-search',calendarSearch],queryFn:()=>searchCalendar({data:{query:calendarSearch}}),enabled:calendarSearch.length>=2&&tab==='dossiers'});
 const assignmentsQuery=useQuery({queryKey:['patient-assignments'],queryFn:async()=>{const r=await supabase.from('team_patients').select('id,last_name,first_name,practitioner,record->source->>rdv');if(r.error)throw r.error;return (r.data??[]) as unknown as SavedFicheRef[];},enabled:tab==='dossiers'});
 const patientQuery = useQuery({queryKey:['all-booked-patients',search],queryFn:()=>searchFn({data:{query:search}}),enabled:tab==='dossiers'});
 const weekStart=new Date(`${start}T12:00:00Z`); weekStart.setUTCDate(weekStart.getUTCDate()-((weekStart.getUTCDay()+6)%7));
 const monthDays=calendarDays(start,'mois');
 const weekDays=calendarDays(weekStart.toISOString().slice(0,10),'semaine');
 const monthFrom=monthDays[0]??start; const monthEnd=monthDays.at(-1)??start;
 const from=view==='semaine'&&weekDays[0]&&weekDays[0]<monthFrom?weekDays[0]:monthFrom;
 const end=view==='semaine'&&weekDays.at(-1)&&weekDays.at(-1)!>monthEnd?weekDays.at(-1)!:monthEnd;
 useEffect(()=>{let active=true;const update=()=>{void loadExternal({data:{from,until:end}}).then(r=>{if(active)setExternal(r);}).catch(()=>{if(active)setExternal(previous=>({...previous,error:'Actualisation des agendas interrompue.'}));});};const timer=window.setInterval(update,60000);const wake=()=>{if(document.visibilityState==='visible')update();};document.addEventListener('visibilitychange',wake);window.addEventListener('focus',update);return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',wake);};},[loadExternal,from,end]);
 useEffect(()=>{let active=true;setError('');void load({data:{from,until:end,practitioners:[]}}).then(d=>{if(active)setData(d);}).catch(()=>{if(active)setError('Les données ne peuvent pas être chargées. Vérifiez votre session.');});void loadExternal({data:{from,until:end}}).then(r=>{if(active)setExternal(r);}).catch(()=>{if(active)setExternal({events:[],error:'Les agendas Google ne peuvent pas être lus pour le moment.'});});void supabase.from('availability_windows').select('*').eq('active',true).then(({data,error})=>{if(active&&!error)setWindows(data??[]);});return()=>{active=false;};},[load,loadExternal,from,end,tab]);
 if(error)return <p role="alert">{error}</p>; if(!data)return <p>Chargement de votre espace…</p>;
 const own=data.members.find(m=>m.user_id===userId); const adminView=data.isAdmin&&!practitionerView; const member=data.members.find(m=>practitionerView?m.display_name===practitionerView:!data.isAdmin?m.user_id===userId:m.id===person); const rows=consolidateBookedCare(practitionerViewRows(data.bookings,member?.display_name??''));
 const priority=cabinetPresentNames(localDay(Date.now()),Date.now(),data.members,windows,data.bookings.filter(b=>b.status!=='cancelled'));
 const filteredExternal=external.events.filter(e=>!member||e.practitioner?.toLowerCase()===member.display_name.toLowerCase());
 const filteredHistory=data.history.filter(h=>!member||h.practitioner.toLowerCase()===member.display_name.toLowerCase());
 const handleLogout=async()=>{await queryClient.cancelQueries();queryClient.clear();await supabase.auth.signOut();await navigate({to:'/admin',replace:true});};
 const openExternal=(event:{id:string;start:string})=>{setStart(localDay(Date.parse(event.start)));setView('jour');setTab('agenda');setExternalFocusId(event.id);};
 const providerResults=(results:Awaited<ReturnType<typeof searchTeamCalendarEvents>>|undefined)=><ul className="grid gap-2">{(results??[]).filter(e=>adminView||e.practitioner.toLowerCase()===(member??own)?.display_name.toLowerCase()).map(e=>{const fiche=savedFicheForEvent(e,assignmentsQuery.data??[],adminView);return <li key={e.id} className="grid gap-2">{e.status==='cancelled'?<p className="rounded-md border border-border bg-muted p-3">{e.title} · {dayFr(e.start)} · {time(e.start)} · Agenda Google : {e.practitioner} · Annulé dans Google</p>:<Button variant="medicalOutline" className="h-auto w-full justify-start whitespace-normal" onClick={()=>openExternal(e)}>{e.title} · {dayFr(e.start)} · {time(e.start)} · Agenda Google : {e.practitioner}</Button>}{fiche&&<p className="text-sm font-semibold">Praticienne de la fiche : {fiche.practitioner ?? 'Non renseignée'}</p>}</li>;})}</ul>;
 const refresh=()=>{void loadExternal({data:{from,until:end}}).then(setExternal);void queryClient.invalidateQueries({queryKey:['all-booked-patients']});void queryClient.invalidateQueries({queryKey:['team-patients']});void queryClient.invalidateQueries({queryKey:['patient-assignments']});void load({data:{from,until:end,practitioners:[]}}).then(setData).catch(()=>setError('Actualisation interrompue.'));};
 const calendar=<>
  {external.error&&<p role="status" className="text-sm text-muted-foreground">{external.error}</p>}
  <TimeTreeAgenda
   date={start}
   view={view}
   bookings={rows}
   history={filteredHistory}
   external={filteredExternal}
   adminView={adminView}
   defaultPractitioner={(['Peggy','Lucie','Sophie'] as const).find(n=>n===(member??own)?.display_name)}
   externalFocusId={externalFocusId}
   onChangeDate={setStart}
   onChangeView={setView}
   onSaved={refresh}
   onOpenPatient={openPatientAnamnesis}
   onOpenSavedPatient={id=>{setSearch('');setSavedPatientId(id);setTab('dossiers');}}
   onCreatePatient={()=>{setTab('nouveau');}}
   onOpenAvailability={id=>{setAvailabilityId(id);setTab('horaires');}}
   onOpenSearch={()=>{setTab('dossiers');}}
  />
 </>;
 const bottomActions=<div className="team-bottom-actions" aria-label="Actions rapides">
  <Button className="action-create-patient" variant="medicalOutline" onClick={()=>{setTab('nouveau');}}><Plus />Créer patient</Button>
  <Button className="action-create-appointment" variant="medicalOutline" onClick={()=>{setPresetSlot(null);setTab('nouveau-rdv');}}><CalendarDays />Créer Nouveau RDV</Button>
  <Button className="action-locality" variant="medicalOutline" onClick={()=>{setTab('localites');}}><MapPin />Disponibilités par commune</Button>
 </div>;
 const selectedPracName = (member ?? own)?.display_name.toLowerCase() ?? '';
 const patientRows=consolidatePatientEntries((patientQuery.data??[]).filter(b=>b.status!=='saved').filter(b=>adminView||!selectedPracName||(b.related_practitioners??[b.practitioner.toLowerCase()]).includes(selectedPracName)));
 const dossiers=<>{calendarSearchQuery.isFetching&&<p>Recherche des réservations Google…</p>}{calendarSearchQuery.error&&<p role="alert">La recherche Google est momentanément indisponible.</p>}{providerResults(calendarSearchQuery.data)}{patientQuery.isLoading&&<p role="status">Chargement des patients…</p>}{patientQuery.error&&<p role="alert">Recherche indisponible.</p>}<ul className="grid gap-3">{patientRows.map(b=><li key={b.id}><TeamAppointmentP3 data={{kind:'booking',bookingId:b.id,firstName:b.first_name,lastName:b.last_name,birthDate:b.birth_date??null,practitioner:b.practitioner,startsAt:b.starts_at,endsAt:b.ends_at,location:b.location==='domicile'?'domicile':'cabinet',address:b.address,phone:b.phone,email:b.email,comment:b.access_notes,archived:b.status==='cancelled',originLabel:careOriginLabel(b)}} adminView={adminView} onOpenPatient={()=>openPatientAnamnesis(b.id)} onSaved={refresh}/></li>)}</ul><TeamPatientsWithoutBooking initialOpenId={savedPatientId} search={search} adminView={adminView} practitioner={adminView?undefined:member?.display_name??own?.display_name}/></>;
 const backToAgenda=tab!=='agenda'&&tab!=='facturation'&&tab!=='horaires'&&tab!=='demi'&&<Button variant="medicalOutline" className="w-fit" onClick={()=>{setPresetSlot(null);setTab('agenda');}}><ArrowLeft className="size-4"/>Retour à l’agenda</Button>;
 const formatBrusselsInput=(ms:number)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(ms)).replace(' ','T');
 return <div className="team-workspace grid gap-4">
  <header className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">{adminView?'Administration':practitionerView?`Praticienne ${practitionerView}`:`Praticienne ${own?.display_name??''}`.trim()}</h2>{tab!=='facturation'&&tab!=='horaires'&&tab!=='demi'&&<Button variant="ghost" onClick={()=>void handleLogout()}><LogOut />Se déconnecter</Button>}</header>
  {((adminView&&tab!=='facturation')||(data.isAdmin&&['horaires','demi'].includes(tab)))&&<div className="team-view-switcher" aria-label="Choisir la vue équipe">{['','Sophie','Peggy','Lucie'].map(name=><Button key={name||'admin'} variant={practitionerView===name?'medical':'medicalOutline'} aria-pressed={practitionerView===name} className={name?'planning-person':undefined} data-person={name.toLowerCase()} onClick={()=>{setPractitionerView(name);setPresetSlot(null);if(!['horaires','demi'].includes(tab))setTab('agenda');setPerson('');setView(initialAgendaView);}}>{name?`Vue ${name}`:'Vue Admin'}</Button>)}</div>}
  {tab!=='localites'&&tab!=='facturation'&&tab!=='horaires'&&tab!=='demi'&&<form className="team-top-search" role="search" onSubmit={e=>{e.preventDefault();if(tab!=='historique')setTab('dossiers');}}>
   <Input aria-label="Rechercher un patient" placeholder="Rechercher un patient (nom, prénom ou naissance)" value={search} onChange={e=>{setSavedPatientId('');setSearch(e.target.value);if(tab!=='historique')setTab('dossiers');}} />
   <Button type="submit" variant="medicalOutline" size="icon" aria-label="Lancer la recherche patient"><Search /></Button>
  </form>}
  {review&&<TeamReview onClose={()=>setReview(false)}/>}
 {!['horaires','demi'].includes(tab)&&<TeamAppointmentReminders showSettings={false} key={practitionerView||'admin'} practitioner={adminView?'':(member??own)?.display_name??''} onOpen={date=>{setStart(localDay(Date.parse(date)));setView('jour');setTab('agenda');}}/>}
 {tab==='localites'&&<>
  <TeamLocalityAvailability
   key={practitionerView||own?.display_name||'admin'}
   practitioner={adminView?undefined:(['peggy','lucie','sophie'] as const).find(n=>n===(member??own)?.display_name.toLowerCase())}
   adminView={adminView}
   onChoose={pick=>{setPresetSlot(pick);setTab('nouveau-rdv');}}
  />
  {backToAgenda}
 </>}
 {tab!=='localites'&&backToAgenda}
 {tab==='nouveau-rdv'&&<section className="grid gap-3"><h3 className="text-xl font-semibold">Créer Nouveau RDV</h3><TeamAppointmentEditor key={presetSlot?`${presetSlot.start}-${presetSlot.practitioner}`:'manual'} initiallyOpen initialStart={presetSlot?formatBrusselsInput(presetSlot.start):undefined} initialPractitioner={presetSlot?(presetSlot.practitioner==='lucie'?'Lucie':presetSlot.practitioner==='sophie'?'Sophie':'Peggy'):(['Peggy','Lucie','Sophie'] as const).find(n=>n===(member??own)?.display_name)} initialLocation={presetSlot?.location} initialPostalCode={presetSlot?.postalCode} initialCity={presetSlot?.city} presetSlot={Boolean(presetSlot)} {...(!adminView&&(member??own)?.display_name?{onlyPractitioner:(member??own)?.display_name.toLowerCase() as 'peggy'|'lucie'|'sophie'}:{})} adminView={adminView} onSaved={()=>{setPresetSlot(null);refresh();}}/></section>}
 {tab==='nouveau'&&<TeamPatientCreate practitioner={(['Peggy','Lucie','Sophie'] as const).find(n=>n===(member??own)?.display_name)} adminView={adminView} onSaved={refresh}/>}

 {tab==='agenda'&&<>{calendar}{bottomActions}<TeamAgendaAlerts practitioner={adminView?undefined:(member??own)?.display_name}/>{adminView&&<section className="grid gap-3 border-t border-border pt-3" aria-label="Outils administrateur"><div className="team-admin-tools"><Button variant="medicalOutline" onClick={()=>setTab('historique')}><Clock className="size-4"/>Historique</Button><Button variant="medicalOutline" onClick={()=>setTab('forcage')}><Clock className="size-4"/>Forçages & transition</Button><Button variant="medicalOutline" onClick={()=>setTab('praticiennes')}><Users className="size-4"/>Praticiennes</Button><Button variant="medicalOutline" onClick={()=>setTab('timetree-import')}><Upload className="size-4"/>Import TimeTree</Button><Button variant="medicalOutline" onClick={()=>setReview(true)}>AVIS PS</Button><Button variant="medicalOutline" asChild><a href="https://ocoeurdupied.be" target="_blank" rel="noreferrer">Site Web ↗</a></Button></div><details className="patient-calendar-settings"><summary className="px-3 py-2 font-semibold">Filtres, urgences cabinet & suivi PDF</summary><div className="grid gap-3 pt-3"><div className="flex flex-wrap gap-2" aria-label="Filtrer l’équipe"><Button variant={!person?'medical':'medicalOutline'} onClick={()=>setPerson('')}>Toute l’équipe</Button>{data.members.filter((m,i,all)=>all.findIndex(n=>n.display_name===m.display_name)===i).map(m=><Button key={m.id} variant={person===m.id?'medical':'medicalOutline'} onClick={()=>setPerson(m.id)}>{m.display_name}</Button>)}</div><p className="text-sm">Cabinet · urgences sur place : {priority.length?priority.join(', '):'aucune praticienne positionnée actuellement'}</p><Button variant="medicalOutline" className="w-fit" disabled={!rows.length} onClick={()=>void exportTeamPdf('Suivi des rendez-vous',['Date','Heure','Patient','Praticienne','Lieu','Situation'],rows.map(b=>[localDay(Date.parse(b.starts_at)),time(b.starts_at),`${b.last_name} ${b.first_name}`,b.practitioner,b.location,b.status==='cancelled'?'Annulé':'Confirmé']),`suivi-${start}.pdf`).catch(()=>setError('Le PDF ne peut pas être préparé.'))}><Download />PDF du suivi</Button><ul className="grid gap-3">{rows.map(b=><li key={b.id} className="border-b border-border pb-3"><p className="text-sm">{localDay(Date.parse(b.starts_at))} · {time(b.starts_at)} · {b.last_name} {b.first_name} · {b.practitioner}</p><details><summary className="px-2 py-1 text-sm">Historique des actions</summary><BookingHistory bookingId={b.id}/></details></li>)}</ul></div></details></section>}</>}
 {['horaires','demi'].includes(tab)&&<TeamAvailability key={practitionerView||'admin'} onSaved={refresh} initialWindowId={availabilityId} onInitialWindowOpened={()=>setAvailabilityId('')} admin={adminView} userId={userId} selectedMember={!adminView ? (member ?? own)?.id : undefined} title={!adminView ? "Mes disponibilités" : tab==='demi'?'Demi-journées & Horaires libres':'Horaires Praticiennes'} />}
 {tab==='facturation'&&<div className="grid gap-5"><div className="billing-subtabs" aria-label="Ma compta"><Button variant={billingView==='prestations'?'medical':'medicalOutline'} aria-pressed={billingView==='prestations'} onClick={()=>setBillingView('prestations')}>Ma compta</Button><Button variant={billingView==='documents'?'medical':'medicalOutline'} aria-pressed={billingView==='documents'} onClick={()=>setBillingView('documents')}>Factures & reçus</Button></div>{billingView==='documents'?<TeamDocuments admin={adminView} selectedName={practitionerView||undefined}/>:<TeamBookings onAppointmentsChanged={refresh} selectedName={adminView?undefined:member?.display_name??own?.display_name} />}</div>}
 {tab==='forcage'&&adminView&&<TeamForcedList/>}
 {tab==='timetree-import'&&adminView&&<AdminTimeTreeImport onImported={refresh} onOpenDossier={openPatientAnamnesis}/>}
 {tab==='historique'&&<TeamAppointmentHistory search={search} selectedName={adminView?undefined:member?.display_name??own?.display_name} />}
 {tab==='dossiers'&&<>{dossiers}{adminView&&<><AdminPatientDossiers search={search}/><LegacyDriveImport/></>}</>}
 {tab==='praticiennes'&&<><div className="flex flex-wrap gap-3">{data.members.map(m=><Button variant="ghost" className="planning-person" data-person={m.display_name.toLowerCase()} aria-pressed={person===m.id} key={m.id} onClick={()=>{setPerson(m.id);setSub('semaine');}}>{m.display_name}</Button>)}</div>{member&&<><h3 className="text-xl font-semibold">Espace de {member.display_name}</h3><div className="flex flex-wrap gap-2">{['semaine','maps','anamnese','facturation','fiches'].map(s=><Button key={s} variant={sub===s?'medical':'medicalOutline'} onClick={()=>setSub(s)}>{({semaine:'Agenda',maps:'Maps',anamnese:'Anamnèse',facturation:'Facturation',fiches:'Fiches techniques'})[s]}</Button>)}</div>{sub==='semaine'&&calendar}{sub==='maps'&&<TravelList rows={rows} />}{sub==='anamnese'&&dossiers}{sub==='facturation'&&<TeamBookings onAppointmentsChanged={refresh} selectedName={member.display_name} />}{sub==='fiches'&&<TechnicalSheets />}</>}{children}</>}
 {!data.isAdmin&&tab==='agenda'&&<><TravelList rows={rows} /><TechnicalSheets /></>}
  <nav className="team-bottom-nav" aria-label="Navigation principale de l’espace équipe">
   {bottomNavTabs.map(t=>{
    const active=tab===t.id||(t.id==='horaires'&&tab==='demi');
   return <button key={t.id} type="button" data-tab={t.id} aria-pressed={active} onClick={()=>{setTab(t.id);setPerson('');setSub('semaine');if(t.id==='agenda'){setView(initialAgendaView);setStart(localDay(Date.now()));}}}><t.icon className="size-4 shrink-0" /><span>{t.label}</span></button>;
   })}
  </nav>
 </div>;
}
function TravelList({rows}:{rows:Booking[]}){return <section className="grid gap-3"><h3 className="text-xl font-semibold">Trajets</h3>{rows.filter(b=>b.location==='domicile'&&b.status!=='cancelled').map(b=><p key={b.id}>{time(b.starts_at)} · {b.last_name} {b.first_name} · {b.address}</p>)}</section>;}
function TechnicalSheets(){return <section className="grid gap-3"><h3 className="text-xl font-semibold">Fiches techniques</h3>{techniques.map(t=><details key={t.title} className="border-b border-border py-3"><summary className="font-semibold">{t.title}</summary><p className="py-3">{t.text}</p></details>)}</section>;}
