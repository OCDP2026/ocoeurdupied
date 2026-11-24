import { lazy,Suspense,useEffect,useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ClientOnly,Link,useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays,Clock,Sun,Receipt,FolderHeart,Users,LogOut,ChevronLeft,ChevronRight,Download,MapPin,Search,Plus } from 'lucide-react';
import { initialAgendaView,practitionerViewRows } from '@/lib/agenda-policy';
import { PatientQuickActions } from './patient-quick-actions';
import { TeamLocalityAvailability } from './team-locality-availability';
import { TeamAppointmentReminders } from './team-appointment-reminders';
import { TeamPatientCreate } from './team-patient-create';
import { AdminPatientDossiers } from './admin-patient-dossiers';
import { TeamPatientsWithoutBooking } from './team-patients-list';
import {TeamAgendaAlerts} from './team-agenda-alerts';
import { calendarDays, type CalendarView } from '@/lib/booking-flow';
import { getTeamPeriod } from '@/lib/team-workspace.functions';
import { searchTeamAppointments } from '@/lib/team-appointment-search.functions';
import { getTeamCalendarEvents, searchTeamCalendarEvents } from '@/lib/team-calendar.functions';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';import { OcdpTeamWorkspaceMobile } from "./ocdp-team-workspace-mobile";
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
import type { Window } from '@/lib/availability';
const PatientCalendar=lazy(()=>import('./patient-calendar'));
type Data=Awaited<ReturnType<typeof getTeamPeriod>>;
type Booking=Data['bookings'][number];
const localDay=(t:number)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date(t));
const time=(s:string)=>new Date(s).toLocaleTimeString('fr-BE',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit'});
const dayFr=(s:string)=>new Date(s).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'2-digit',year:'numeric'});
const settingsTabs=[{id:'agenda',label:'Agenda',icon:CalendarDays},{id:'horaires',label:'Horaires Praticiennes',icon:Clock},{id:'demi',label:'Demi-journées & Horaires libres',icon:Sun},{id:'facturation',label:'Facturation',icon:Receipt},{id:'dossiers',label:'Dossiers Patients',icon:FolderHeart},{id:'praticiennes',label:'Praticiennes',icon:Users}];
export function TeamWorkspace({userId,children}:{userId:string;children?:React.ReactNode}) {
 const load=useServerFn(getTeamPeriod); const searchFn=useServerFn(searchTeamAppointments); const loadExternal=useServerFn(getTeamCalendarEvents); const [external,setExternal]=useState<Awaited<ReturnType<typeof getTeamCalendarEvents>>>({events:[],error:''}); const navigate=useNavigate(); const queryClient=useQueryClient();
 const [availabilityId,setAvailabilityId]=useState('');
 const [patientId,setPatientId]=useState(''); const [savedPatientId,setSavedPatientId]=useState(''); const [externalFocusId,setExternalFocusId]=useState('');
 const searchCalendar=useServerFn(searchTeamCalendarEvents);
 const [calendarSearch,setCalendarSearch]=useState('');

 const goPatient=useNavigate();
 useEffect(()=>{if(patientId)void goPatient({to:'/anamnese/$bookingId',params:{bookingId:patientId}});},[patientId,goPatient]);
 const [start,setStart]=useState(localDay(Date.now())); const [data,setData]=useState<Data|null>(null); const [error,setError]=useState('');
 const [tab,setTab]=useState('agenda'); const [person,setPerson]=useState(''); const [sub,setSub]=useState('semaine'); const [search,setSearch]=useState('');
 useEffect(()=>{const timer=setTimeout(()=>setCalendarSearch(search.trim()),400);return()=>clearTimeout(timer);},[search]);
 const [review,setReview]=useState(false); const [view,setView]=useState<CalendarView>(initialAgendaView); const [practitionerView,setPractitionerView]=useState('');
 const [windows,setWindows]=useState<Window[]>([]); const [billingView,setBillingView]=useState<'documents'|'prestations'>('prestations');
 const [searchOpen,setSearchOpen]=useState(false); const [agendaQuery,setAgendaQuery]=useState(''); const [agendaResults,setAgendaResults]=useState<Awaited<ReturnType<typeof searchTeamAppointments>>|null>(null); const [searching,setSearching]=useState(false); const [focusId,setFocusId]=useState('');
 useEffect(()=>{const back=()=>{setTab('agenda');setSearchOpen(false);setReview(false);setPatientId('');};window.addEventListener('ocdp-team-back',back);return()=>window.removeEventListener('ocdp-team-back',back);},[]);
 const calendarSearchQuery=useQuery({queryKey:['provider-patient-search',calendarSearch],queryFn:()=>searchCalendar({data:{query:calendarSearch}}),enabled:calendarSearch.length>=2&&tab==='dossiers'});
 const agendaCalendarQuery=useQuery({queryKey:['provider-agenda-search',agendaQuery],queryFn:()=>searchCalendar({data:{query:agendaQuery.trim()}}),enabled:searchOpen&&agendaResults!==null&&agendaQuery.trim().length>=2});
 const patientQuery = useQuery({queryKey:['all-booked-patients',search],queryFn:()=>searchFn({data:{query:search}}),enabled:tab==='dossiers'});
 const weekStart=new Date(`${start}T12:00:00Z`); weekStart.setUTCDate(weekStart.getUTCDate()-((weekStart.getUTCDay()+6)%7));
 const days=calendarDays(view==='semaine'?weekStart.toISOString().slice(0,10):start,view); const from=days[0]??start; const end=days.at(-1)??start;
 useEffect(()=>{let active=true;const update=()=>{void loadExternal({data:{from,until:end}}).then(r=>{if(active)setExternal(r);}).catch(()=>{if(active)setExternal(previous=>({...previous,error:'Actualisation des agendas interrompue.'}));});};const timer=window.setInterval(update,60000);const wake=()=>{if(document.visibilityState==='visible')update();};document.addEventListener('visibilitychange',wake);window.addEventListener('focus',update);return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',wake);};},[loadExternal,from,end]);
 useEffect(()=>{let active=true;setError('');void load({data:{from,until:end,practitioners:[]}}).then(d=>{if(active)setData(d);}).catch(()=>{if(active)setError('Les données ne peuvent pas être chargées. Vérifiez votre session.');});void loadExternal({data:{from,until:end}}).then(r=>{if(active)setExternal(r);}).catch(()=>{if(active)setExternal({events:[],error:'Les agendas Google ne peuvent pas être lus pour le moment.'});});void supabase.from('availability_windows').select('*').eq('active',true).then(({data,error})=>{if(active&&!error)setWindows(data??[]);});return()=>{active=false;};},[load,loadExternal,from,end,tab]);
 if(error)return <p role="alert">{error}</p>; if(!data)return <p>Chargement de votre espace…</p>;
 const own=data.members.find(m=>m.user_id===userId); const adminView=data.isAdmin&&!practitionerView; const member=data.members.find(m=>practitionerView?m.display_name===practitionerView:m.id===person); const rows=practitionerViewRows(data.bookings,member?.display_name??'');
 const visibleTabs=!adminView?[{id:'agenda',label:'Agenda',icon:CalendarDays},{id:'dossiers',label:'Patients',icon:FolderHeart},{id:'horaires',label:'Mes disponibilités',icon:Sun},{id:'facturation',label:'Ma facturation',icon:Receipt}]:[{id:'agenda',label:'Agenda',icon:CalendarDays},{id:'historique',label:'Historique',icon:Clock},{id:'dossiers',label:'Anamnèse',icon:FolderHeart},{id:'facturation',label:'Facturation',icon:Receipt},...(adminView?[{id:'forcage',label:'Forçages & transition',icon:Clock}]:[])];

 const priority=cabinetPresentNames(localDay(Date.now()),Date.now(),data.members,windows,data.bookings.filter(b=>b.status!=='cancelled'));
 const openExternal=(event:{id:string;start:string})=>{setStart(localDay(Date.parse(event.start)));setView('jour');setTab('agenda');setExternalFocusId(event.id);setSearchOpen(false);};
 const providerResults=(results:Awaited<ReturnType<typeof searchTeamCalendarEvents>>|undefined)=><ul className="grid gap-2">{(results??[]).filter(e=>adminView||e.practitioner.toLowerCase()===(member??own)?.display_name.toLowerCase()).map(e=><li key={e.id}>{e.status==='cancelled'?<p className="rounded-md border border-border bg-muted p-3">{e.title} · {dayFr(e.start)} · {time(e.start)} · {e.practitioner} · Annulé dans Google</p>:<Button variant="medicalOutline" className="h-auto w-full justify-start whitespace-normal" onClick={()=>openExternal(e)}>{e.title} · {dayFr(e.start)} · {time(e.start)} · {e.practitioner} · Agenda Google</Button>}</li>)}</ul>;
 const refresh=()=>{void loadExternal({data:{from,until:end}}).then(setExternal);void queryClient.invalidateQueries({queryKey:['all-booked-patients']});void queryClient.invalidateQueries({queryKey:['team-patients']});void load({data:{from,until:end,practitioners:[]}}).then(setData).catch(()=>setError('Actualisation interrompue.'));};
 const runAgendaSearch=()=>{const q=agendaQuery.trim();if(q.length<2)return;setSearching(true);void searchFn({data:{query:q}}).then(r=>setAgendaResults(r)).catch(()=>setError('La recherche ne peut pas être effectuée. Vérifiez votre session.')).finally(()=>setSearching(false));};
 const openResult=(b:{id:string;starts_at:string})=>{if(b.id.startsWith('patient-')){setSavedPatientId(b.id.slice(8));setSearch('');setTab('dossiers');setSearchOpen(false);return;}setPatientId(b.id);setPerson('');setStart(localDay(Date.parse(b.starts_at)));setView('jour');setFocusId('');setSearchOpen(false);setAgendaResults(null);setAgendaQuery('');};
 const searchPanel=searchOpen&&<div className="grid gap-3 rounded-lg border border-border p-4" role="search" aria-label="Recherche dans l’agenda"><form className="flex flex-wrap items-center gap-2" onSubmit={e=>{e.preventDefault();runAgendaSearch();}}><Input aria-label="Nom, prénom ou date de naissance" placeholder="Nom, prénom ou date de naissance (ex. 12/03/1965)" value={agendaQuery} onChange={e=>setAgendaQuery(e.target.value)} className="max-w-xs" autoFocus /><Button type="submit" variant="medical" disabled={searching||agendaQuery.trim().length<2}>{searching?'Recherche…':'Rechercher'}</Button><Button type="button" variant="ghost" onClick={()=>{setSearchOpen(false);setAgendaResults(null);setAgendaQuery('');}}>Fermer</Button></form>{agendaResults&&(agendaResults.length?<ul className="grid gap-2">{agendaResults.map(b=><li key={b.id}><Button variant="medicalOutline" className="w-full justify-start" onClick={()=>openResult(b)}>{b.status==='saved'?'Fiche patient':`${dayFr(b.starts_at)} · ${time(b.starts_at)}`} · {b.last_name} {b.first_name} · {b.practitioner}{b.status==='cancelled'?' · Annulé':''}</Button></li>)}</ul>:<p>Aucune fiche enregistrée ne correspond à cette recherche.</p>)}{agendaCalendarQuery.isFetching&&<p>Recherche dans Google…</p>}{agendaCalendarQuery.error&&<p role="alert">L’agenda Google ne peut pas être recherché pour le moment.</p>}{providerResults(agendaCalendarQuery.data)}</div>;
 const calendar=<><div className={`patient-calendar-toolbar${adminView?'':' practitioner-calendar-toolbar'}`}><div className="flex flex-wrap items-center gap-2"><Button variant="medicalOutline" size="icon" aria-label="Période précédente" onClick={()=>setStart(shiftDate(start,view,-1))}><ChevronLeft /></Button><Button variant="medicalOutline" onClick={()=>setStart(localDay(Date.now()))}>Aujourd’hui</Button><Button variant="medicalOutline" size="icon" aria-label="Période suivante" onClick={()=>setStart(shiftDate(start,view,1))}><ChevronRight /></Button><Input type="date" aria-label="Date de l’agenda" className="w-auto" value={start} onChange={e=>{if(e.target.value)setStart(e.target.value);}} /><Button variant="medicalOutline" size="icon" aria-label="Rechercher un rendez-vous ou un patient" aria-pressed={searchOpen} onClick={()=>setSearchOpen(o=>!o)}><Search /></Button></div><div className="flex gap-2" aria-label="Vue du calendrier">{(['jour','semaine','mois'] as const).map(v=><Button key={v} variant={view===v?'medical':'medicalOutline'} aria-pressed={view===v} onClick={()=>setView(v)}>{v==='jour'?'Jour':v==='semaine'?'Semaine':'Mois'}</Button>)}</div></div>{searchPanel}{external.error&&<p role="status" className="text-sm text-muted-foreground">{external.error}</p>}<ClientOnly fallback={<p>Chargement du calendrier…</p>}><Suspense fallback={<p>Chargement du calendrier…</p>}><PatientCalendar date={start} view={view} bookings={rows} history={data.history.filter(h=>!member||h.practitioner.toLowerCase()===member.display_name.toLowerCase())} onSaved={refresh} onOpenAvailability={id=>{setAvailabilityId(id);setTab('horaires');}} onOpenPatient={id=>{setPatientId(id);}} onOpenSavedPatient={id=>{setPatientId('');setSearch('');setSavedPatientId(id);setTab('dossiers');}} focusId={focusId} externalFocusId={externalFocusId} external={external.events.filter(e=>!member||e.practitioner?.toLowerCase()===member.display_name.toLowerCase())} defaultPractitioner={(['Peggy','Lucie','Sophie'] as const).find(n=>n===(member??own)?.display_name)} adminView={adminView}/></Suspense></ClientOnly></>;
 const patientRows=(patientQuery.data??[]).filter(b=>b.status!=='saved').filter(b=>!(!adminView&&(member??own)?.display_name&&b.practitioner.toLowerCase()!==(member??own)?.display_name.toLowerCase())).filter((b,i,all)=>all.findIndex(r=>r.last_name.toLowerCase()===b.last_name.toLowerCase()&&r.first_name.toLowerCase()===b.first_name.toLowerCase()&&r.birth_date===b.birth_date)===i);
 const mappedAppointments = (data?.bookings ?? []).map((b: any) => ({
    id: String(b.id),
    patientId: b.patientId ? String(b.patientId) : undefined,
    patientName: String(b.patientName ?? b.patient_name ?? "Patient"),
    birthDate: b.birthDate ?? b.birth_date ?? "",
    postalCodeOrPlace: b.postalCode ?? b.postal_code ?? b.commune ?? "",
    address: String(b.address ?? ""),
    date: String(b.date ?? selectedDate ?? ""),
    startTime: String(b.startTime ?? b.start_time ?? "08:00"),
    endTime: String(b.endTime ?? b.end_time ?? "08:45"),
    practitioner: (["peggy", "lucie", "sophie"].includes(
      String(b.practitioner ?? "").toLowerCase()
    )
      ? String(b.practitioner).toLowerCase()
      : "peggy") as "peggy" | "lucie" | "sophie",
    careType: b.careType ?? b.care_type ?? "",
    isOff: Boolean(b.isOff ?? b.is_off ?? false),
  }));

  const currentPractitioner = (
    ["peggy", "lucie", "sophie"].includes(
      String(practitionerView ?? "").toLowerCase()
    )
      ? String(practitionerView).toLowerCase()
      : "peggy"
  ) as "peggy" | "lucie" | "sophie";

  return (
    <div className="team-workspace grid gap-6">
      <OcdpTeamWorkspaceMobile
        appointments={mappedAppointments}
        defaultPractitioner={currentPractitioner}
        onSelectCreateTab={(date, practitioner) => {
          setStart(new Date(`${date}T12:00:00Z`));
          setTab("create");
          if (practitioner) {
            setPractitionerView(practitioner);
          }
        }}
        onOpenPatientQuickActions={(appt) => {
          if (appt.patientId) {
            setSavedPatientId(appt.patientId);
          }
          setTab("dossiers");
        }}
        onOpenBillingTab={() => {
          setTab("facturation");
        }}
        secondaryToolsContent={
          <div className="space-y-4">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">
                {adminView
                  ? "Administration"
                  : (member?.name ?? member?.display_name ?? "")}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <TeamAppointmentReminders
                  showSettings={false}
                  key={`${practitionerView || "admin"}`}
                  practitioner={
                    adminView ? undefined : member?.name || member?.display_name
                  }
                  onOpen={(date) => {
                    setStart(new Date(`${date}T12:00:00Z`));
                    setTab("agenda");
                  }}
                />
                {tab === "localites" && (
                  <TeamLocalityAvailability
                    key={`${practitionerView || "own"}`}
                    displayName={
                      adminView ? "admin" : member?.name || member?.display_name
                    }
                    practitioner={
                      (["peggy", "lucie", "sophie"] as const).find(
                        (p) =>
                          (member?.name || member?.display_name || "")
                            .toLowerCase()
                            .includes(p)
                      ) ||
                      (adminView ? "admin" : undefined)
                    }
                  />
                )}
                {tab === "agenda" && (
                  <TeamLocalityAvailability
                    key={`${practitionerView || "own"}`}
                    displayName={
                      adminView ? "admin" : member?.name || member?.display_name
                    }
                    practitioner={
                      (["peggy", "lucie", "sophie"] as const).find(
                        (p) =>
                          (member?.name || member?.display_name || "")
                            .toLowerCase()
                            .includes(p)
                      ) ||
                      (adminView ? "admin" : undefined)
                    }
                  />
                )}
                {tab === "agenda" && calendarView === "week" && !adminView && (
                  <Button
                    variant="medicalOutline"
                    onClick={() => {
                      setTab("horaires");
                    }}
                  >
                    Voir disponibilités
                  </Button>
                )}
                {tab === "facturation" && (
                  <div className="grid gap-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="billing-status"
                        aria-label="Facturation"
                      >
                        Facturation
                      </span>
                      <Button
                        variant={billingView === "prestations" ? "default" : "outline"}
                        onClick={() => setBillingView("prestations")}
                      >
                        Prestations
                      </Button>
                    </div>
                  </div>
                )}
                {tab === "horaires" && !adminView && (
                  <Button
                    variant="medicalOutline"
                    onClick={() => setTab("agenda")}
                  >
                    Retour à l'agenda
                  </Button>
                )}
              </div>
            </header>

            {tab === "historique" && (
              <BookingHistory
                search={search}
                onSelect={(id) => {
                  setSavedPatientId(id);
                  setTab("dossiers");
                }}
              />
            )}

            {tab === "dossiers" && (
              <div className="space-y-4">
                <AdminPatientDossiers search={search} />
                <TeamPatientsWithoutBooking search={search} />
              </div>
            )}

            {tab === "create" && !adminView && (
              <div className="grid gap-3">
                <h3 className="text-lg font-semibold">Créer un rendez-vous</h3>
                <TeamPatientCreate
                  practitioner={
                    (["peggy", "lucie", "sophie"] as const).find(
                      (p) =>
                        (member?.name || member?.display_name || "")
                          .toLowerCase()
                          .includes(p)
                    ) ||
                    (adminView ? "admin" : undefined)
                  }
                />
              </div>
            )}

            {tab === "praticiens" && (
              <div className="flex flex-wrap gap-2">
                {data.members.map((m) => (
                  <Button
                    key={m.id ?? m.user_id ?? m.name}
                    variant="ghost"
                    className="planning-person"
                    data-person={m.name ?? m.display_name}
                  >
                    {m.name ?? m.display_name}
                  </Button>
                ))}
              </div>
            )}

            {data.isTechnical && tab === "agenda" && (
              <TrajetsList rows={rows} />
            )}
            {data.isTechnical && <TechnicalEvents />}
          </div>
        }
      />
    </div>
  );
}
function TravelList({rows}:{rows:Booking[]}){return <section className="grid gap-3"><h3 className="text-xl font-semibold">Trajets</h3>{rows.filter(b=>b.location==='domicile'&&b.status!=='cancelled').map(b=><div key={b.id} className="flex flex-wrap items-center gap-3 border-b border-border py-3"><span>{time(b.starts_at)} · {b.last_name} {b.first_name}</span><Button variant="medical" asChild><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}`} target="_blank" rel="noreferrer"><MapPin />Google Maps</a></Button><Button variant="medical" asChild><a href={`https://waze.com/ul?q=${encodeURIComponent(b.address)}&navigate=yes`} target="_blank" rel="noreferrer">Waze</a></Button></div>)}</section>;}
function TechnicalSheets(){return <section className="grid gap-3"><h3 className="text-xl font-semibold">Fiches techniques</h3>{techniques.map(t=><details key={t.title} className="border-b border-border py-3"><summary className="font-semibold">{t.title}</summary><p className="py-3">{t.text}</p></details>)}</section>;}
function shiftDate(date:string,view:CalendarView,direction:number){const d=new Date(`${date}T12:00:00Z`);if(view==='mois'){d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+direction);}else d.setUTCDate(d.getUTCDate()+direction*(view==='semaine'?7:1));return d.toISOString().slice(0,10);}
