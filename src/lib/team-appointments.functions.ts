import { googleEventTitle } from './appointment-title';
import { assertPractitionerChange, canReassignPractitioner } from './practitioner-assignment';
import { createServerFn } from '@tanstack/react-start';
import { appointmentFields, appointmentDraft, appointmentMutationFields } from './team-appointment-fields';

import { firstAvailable } from './next-availability';
import { hashToken } from './booking-management.functions';
import { appointmentDuration, upcomingDates, practitioners, referralOptions } from './booking-rules';
import { sectorFromAddress } from './home-sectors';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { formatUserErrorMessage, normalizeIsoDatetime } from './user-error-message';

const isoDatetimeField = z.string().transform((value, ctx) => {
  const normalized = normalizeIsoDatetime(value);
  if (!normalized) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'La date et l’heure du rendez-vous sont invalides.' });
    return z.NEVER;
  }
  return normalized;
});

const extraEmailsField = z
  .string()
  .max(600)
  .optional()
  .transform(v => [...new Set((v ?? '').split(/[\s,;]+/).map(e => e.trim().toLowerCase()).filter(Boolean))])
  .pipe(z.array(z.string().email('Adresse e-mail supplémentaire invalide.')).max(5, 'Maximum 5 adresses supplémentaires.'));

const saveAppointmentSchema = z.object({
  bookingId: z.string().uuid().optional(),
  action: z.literal('save'),
  practitioner: z.enum(['Peggy', 'Lucie', 'Sophie']),
  location: z.enum(['cabinet', 'domicile']),
  starts: isoDatetimeField,
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  phone: z.string().max(50),
  email: z.union([z.string().email(), z.literal('')]),
  extraEmails: extraEmailsField,
  address: z.string().max(400),
  sector: z.string().max(80),
  accessNotes: z.string().trim().max(500).optional(),
  changeReason: z.string().trim().min(1).max(500),
  force: z.boolean().optional(),
  skipPatientEmail: z.boolean().optional(),
  historical: z.boolean().optional(),
  referral: z.enum(referralOptions).optional(),
  referralOther: z.string().trim().max(200).optional(),
});

const cancelAppointmentSchema = z.object({
  bookingId: z.string().uuid(),
  action: z.literal('cancel'),
  practitioner: z.enum(['Peggy', 'Lucie', 'Sophie']).optional(),
  location: z.enum(['cabinet', 'domicile']).optional(),
  starts: z.string().optional().transform(v => normalizeIsoDatetime(v) ?? undefined),
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  birthDate: z.string().max(20).optional(),
  phone: z.string().max(50).optional(),
  email: z.string().max(200).optional(),
  extraEmails: z.string().max(600).optional(),
  address: z.string().max(400).optional(),
  sector: z.string().max(80).optional(),
  accessNotes: z.string().trim().max(500).optional(),
  changeReason: z.string().trim().min(1, 'Veuillez préciser le motif de l’annulation.').max(500),
  force: z.boolean().optional(),
  skipPatientEmail: z.boolean().optional(),
  historical: z.boolean().optional(),
  referral: z.enum(referralOptions).optional(),
  referralOther: z.string().trim().max(200).optional(),
});

const teamAppointmentInputSchema = z.discriminatedUnion('action', [saveAppointmentSchema, cancelAppointmentSchema]);

export const getTeamAppointment = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(d=>z.object({bookingId:z.string().uuid()}).parse(d))
 .handler(async({data,context})=>{
  const access=await context.supabase.rpc('can_access_booking',{_booking_id:data.bookingId});
  if(access.error||!access.data)throw new Error('Ce rendez-vous n’est pas affecté à votre compte ou n’existe plus.');
  const result=await context.supabase.from('bookings').select(appointmentFields).eq('id',data.bookingId).is('purged_at',null).single();
  if(result.error||!result.data)throw new Error('Le rendez-vous n’a pas pu être chargé. Réessayez.');
  return result.data;
 });

export const saveTeamAppointment=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>{
  const parsed = teamAppointmentInputSchema.safeParse(d);
  if (!parsed.success) throw new Error(formatUserErrorMessage(parsed.error.message, 'Les informations du rendez-vous sont invalides.'));
  return parsed.data;
}).handler(async({data:rawData,context})=>{
 const {data:team,error:teamError}=await context.supabase.rpc('is_team_member',{_user_id:context.userId});if(teamError||!team)throw new Error('Accès équipe refusé.');
 const {data:member,error:memberError}=await context.supabase.from('team_members').select('display_name').eq('user_id',context.userId).eq('active',true).single();if(memberError||!member)throw new Error('Compte équipe introuvable.');
 const {data:admin,error:roleError}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(roleError)throw new Error('Accès non vérifiable.');
 const old=rawData.bookingId?await context.supabase.from('bookings').select(appointmentMutationFields).eq('id',rawData.bookingId).single():null;
 if(old&&(old.error||!old.data))throw new Error('Rendez-vous inaccessible.');
 const data = rawData.action === 'cancel' && old?.data
   ? {
       ...rawData,
       practitioner: (old.data.practitioner === 'Lucie' ? 'Lucie' : old.data.practitioner === 'Sophie' ? 'Sophie' : 'Peggy') as 'Peggy' | 'Lucie' | 'Sophie',
       location: (old.data.location === 'domicile' ? 'domicile' : 'cabinet') as 'cabinet' | 'domicile',
       starts: normalizeIsoDatetime(old.data.starts_at) ?? new Date(old.data.starts_at).toISOString(),
       firstName: old.data.first_name,
       lastName: old.data.last_name,
       birthDate: old.data.birth_date,
       phone: old.data.phone,
       email: old.data.email ?? '',
       extraEmails: (old.data.extra_emails ?? []).filter(Boolean),
       address: old.data.address ?? '',
       sector: sectorFromAddress(old.data.address)?.slug ?? '',
       accessNotes: rawData.accessNotes ?? old.data.access_notes ?? undefined,
     }
   : (rawData as z.infer<typeof saveAppointmentSchema>);
 if(!old?.data&&!admin&&member.display_name.trim().toLowerCase()!==data.practitioner.toLowerCase())throw new Error('Vous pouvez créer uniquement vos propres rendez-vous.');
 if(old?.data){const canChange=canReassignPractitioner(!!admin,member.display_name,old.data.practitioner);assertPractitionerChange(canChange,old.data.practitioner,data.practitioner);}
 if(data.bookingId){const allowed=await context.supabase.rpc('can_access_booking',{_booking_id:data.bookingId});if(allowed.error||!allowed.data)throw new Error('Modification refusée.');}
 if (old?.data?.status === 'cancelled' && data.action === 'save') {
  const changed = await context.supabase.from('bookings').update({
   practitioner: data.practitioner, first_name: data.firstName, last_name: data.lastName,
   birth_date: data.birthDate, phone: data.phone, email: data.email || null,
   address: data.address, location: data.location, access_notes: data.accessNotes ?? null,
   extra_emails: data.extraEmails, change_reason: data.changeReason, change_original_practitioner: null,
  }).eq('id',old.data.id).eq('status','cancelled').select('id').single();
  if(changed.error||!changed.data)throw new Error('La fiche du rendez-vous annulé n’a pas pu être modifiée.');
  return {ok:true,bookingId:old.data.id,driveArchived:false,emailSent:false,emailSkipped:true,notificationSent:false};
 }
 if(old?.data&&(old.data.status!=='confirmed'||old.data.operation_id))throw new Error(old.data.status==='cancelled'?'Ce rendez-vous est déjà annulé.':'Une opération est déjà en cours sur ce rendez-vous.');
 if(data.location==='domicile')data.sector=sectorFromAddress(data.address)?.slug??data.sector;
 const duration=appointmentDuration(data.location);
 const start=Date.parse(data.starts);
 // Existing appointments keep their stored length (e.g. former 45-minute cabinet slots) while their time and place stay unchanged; the 1 h minimum applies to new or moved slots.
 const sameTimeAndPlace=!!old?.data&&Date.parse(old.data.starts_at)===start&&old.data.location===data.location;
 const storedEnd=old?.data?Date.parse(old.data.ends_at):NaN;
 const end=sameTimeAndPlace&&storedEnd>start?storedEnd:start+duration*60000;
 const keepStoredOverride=sameTimeAndPlace&&old?.data?.practitioner===data.practitioner;
 const key=data.practitioner.toLowerCase();
 const {hasBookingCalendar}=await import('./google-calendar.server');
 const historicalEdit=!!admin&&!!old?.data&&!old.data.calendar_event_id&&Date.parse(old.data.starts_at)<Date.now()&&start<Date.now()&&data.action==='save';
 const historical=(!!data.historical&&!!admin)||historicalEdit;
 if(data.historical&&!admin)throw new Error('L’encodage des prises en charge passées est réservé à l’administration.');
 if(historical&&!historicalEdit&&(Date.parse(data.starts)>=Date.now()||data.action!=='save'||data.bookingId))throw new Error('Une prise en charge passée doit avoir une date antérieure à aujourd’hui.');
 if(historical&&Date.parse(data.starts)<Date.parse('2025-01-01T00:00:00Z'))throw new Error('Les prises en charge passées remontent au plus tard au 01.01.2025.');
 if(!historical&&data.action==='save'&&!hasBookingCalendar(key==='lucie'?'lucie':key==='peggy'?'peggy':'sophie'))throw new Error('L’agenda Google de cette praticienne doit être connecté avant de modifier ses rendez-vous.');
 const {freeSlots}=await import('./booking-availability.server');
 const {insertEvent,patchEvent}=await import('./google-calendar.server');
const forced=(!!data.force||!!data.historical||historicalEdit)&&!!admin;
 if(data.skipPatientEmail&&!admin)throw new Error('Cette option est réservée à l’administration.');
 const skipPatientEmail=!!data.skipPatientEmail&&!!admin;
 if(data.force&&!admin)throw new Error('Le forçage est réservé à l’administration.');
 const scheduleChanged = !old?.data || Date.parse(old.data.starts_at)!==start || old.data.practitioner!==data.practitioner || old.data.location!==data.location;
 if(data.action==='save'&&!forced&&scheduleChanged&&sameTimeAndPlace&&old?.data){
  const {sameTimeReassignmentConflict}=await import('./booking-availability.server');
  if(await sameTimeReassignmentConflict(key==='lucie'?'lucie':key==='peggy'?'peggy':'sophie',start,end,{bookingId:old.data.id,eventId:old.data.calendar_event_id}))
   return {ok:false,nextStart:null,error:`${data.practitioner} a déjà un rendez-vous à cette heure. Choisissez une autre praticienne ou une autre heure.`};
 } else if(data.action==='save'&&!forced&&scheduleChanged){
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date(start));
  const available=await freeSlots(day,key==='lucie'?'lucie':key==='peggy'?'peggy':'sophie',duration,data.location,{...(old?.data?{bookingId:old.data.id,eventId:old.data.calendar_event_id}:{}),...(data.sector?{sector:data.sector}:{})});
  if(!available.includes(start)) {
    const next = await firstAvailable(upcomingDates(Math.max(Date.now(),start),90).map(d=>d.date),start,async day => (await freeSlots(day,key==='lucie'?'lucie':key==='peggy'?'peggy':'sophie',duration,data.location,{...(old?.data?{bookingId:old.data.id,eventId:old.data.calendar_event_id}:{}),...(data.sector?{sector:data.sector}:{})})).map(start=>({start})));
    return {ok:false,nextStart:next?.choice.start??null,error:next?'Créneau indisponible. Une prochaine disponibilité est proposée.':'Aucune disponibilité vérifiée sur les 90 prochains jours.'};
  }
 }
 const existingDocs=old?.data?(await context.supabase.from('patient_documents').select('kind,number').eq('booking_id',old.data.id)).data:null;
 // Authenticated RLS and transaction-locked booking triggers are the reservation boundary.
 const operation=crypto.randomUUID();
 const managementToken=Array.from(crypto.getRandomValues(new Uint8Array(32))).map(v=>v.toString(16).padStart(2,'0')).join('');
 const managementHash=await hashToken(managementToken);
 const moved=!!old?.data && data.action==='save' && (Date.parse(old.data.starts_at)!==start || old.data.practitioner!==data.practitioner);
 const patch={practitioner:data.practitioner,first_name:data.firstName,last_name:data.lastName,birth_date:data.birthDate,phone:data.phone,email:data.email,address:data.address,location:data.location,starts_at:data.starts,ends_at:new Date(end).toISOString(),sector:data.location==='domicile'?data.sector||null:null,access_notes:data.accessNotes?.trim()||null,extra_emails:data.extraEmails.filter(e=>e!==data.email.toLowerCase()),...(keepStoredOverride&&!forced?{}:{admin_override:forced}),...(data.referral?{referral:data.referral,referral_other:data.referral==='Autre'?data.referralOther||null:null}:{})};
 const reserved=old?.data?await context.supabase.from('bookings').update({...(data.action==='save'?patch:{}),status:'changing',operation_id:operation,last_actor_id:context.userId,change_original_start:old.data.starts_at,change_original_practitioner:old.data.practitioner,change_reason:data.changeReason}).eq('id',old.data.id).eq('status','confirmed').is('operation_id',null).select('id').single():await context.supabase.from('bookings').insert({...patch,practitioner:data.practitioner,care:'Soin de pédicure médicale',referral:data.referral??'Doctoranytime',origin:'internal',status:'changing',operation_id:operation,last_actor_id:context.userId,management_token_hash:managementHash,change_reason:data.changeReason}).select('id').single();
 if(reserved.error||!reserved.data)throw new Error(refusalMessage(reserved.error?.message??'',forced));
 const id=reserved.data.id;
 try{
  const {calendarDossierFields}=await import('./calendar-dossier.server');
  const body=data.action==='cancel'?{transparency:'transparent',colorId:'8'}:{colorId:practitioners.find(p=>p.name===data.practitioner)?.bookingColorId,...await calendarDossierFields(id,{...data,address:data.address,sector:data.sector}),summary:googleEventTitle(data),start:{dateTime:data.starts,timeZone:'Europe/Brussels'},end:{dateTime:new Date(end).toISOString(),timeZone:'Europe/Brussels'}};
  let eventId=old?.data?.calendar_event_id;
  if(historical){}else if(eventId&&old?.data&&moved){await patchEvent(old.data.practitioner.toLowerCase(),eventId,{transparency:'transparent',colorId:'8'});const {copyMovedEvent}=await import('./google-calendar.server');eventId=await copyMovedEvent(old.data.practitioner.toLowerCase(),eventId,key,{...body,id:operation.replaceAll('-','')});}else if(eventId)await patchEvent(key,eventId,body);else if(data.action==='save'){const event=await insertEvent(key,{...body,id:id.replaceAll('-','')});eventId=event.id;}
  const final=await context.supabase.from('bookings').update({status:data.action==='cancel'?'cancelled':'confirmed',operation_id:null,calendar_event_id:eventId??null,...(moved?{rescheduled_at:new Date().toISOString(),reschedule_count:(old?.data?.reschedule_count??0)+1}:{}),...(data.action==='cancel'?{cancelled_at:new Date().toISOString()}:{})}).eq('id',id).eq('operation_id',operation);
  if(final.error)throw new Error();
  let driveArchived = false;
  if(data.action==='save') {
    if(!old?.data) { const clinical=await context.supabase.rpc('read_clinical_dossier',{_booking_id:id});if(!clinical.error&&clinical.data){try{const {resumeLegacyClinical}=await import('./legacy-clinical.server');const resumed=await resumeLegacyClinical(id,context.supabase,clinical.data as unknown as {record:{dossier:import('./anamnesis/model').Patient;version:number}|null});if(resumed.record){const {archiveClinicalDossier}=await import('./clinical-drive.server');driveArchived=await archiveClinicalDossier(id,resumed.record.version,resumed.record.dossier,context.supabase);}}catch{driveArchived=false;}} }
    else { const clinical=await context.supabase.rpc('read_clinical_dossier',{_booking_id:id}); if(!clinical.error&&clinical.data){const record=(clinical.data as unknown as {record?:{version:number;dossier:unknown}}).record;if(record){const {archiveClinicalDossier}=await import('./clinical-drive.server');driveArchived=await archiveClinicalDossier(id,record.version,record.dossier,context.supabase);}} }
  }
  let emailSent=false;
  try {
    const {sendTemplateEmail}=await import('./email-templates/send-email');
    const summary=`${new Date(data.starts).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})} avec ${data.practitioner}`;
    const recipients=[data.email,...data.extraEmails.filter(e=>e!==data.email.toLowerCase())].filter(e=>Boolean(e&&e.includes('@')));
    let result={sent:false};if(!skipPatientEmail&&!historical)for(const [index,recipient] of recipients.entries()){const sent=await sendTemplateEmail(!old?.data?'booking-confirmation':'booking-update',recipient,{templateData:{firstName:data.firstName,summary,kind:data.action==='cancel'?'annulation':'modification',location:data.location==='cabinet'?'Cabinet, Eeuwfeestlaan 6, 1860 Meise':data.address,...(!old?.data?{manageUrl:`https://ocoeurdupied.be/gerer-rendez-vous#cle=${managementToken}`}:{})},idempotencyKey:`booking-${data.action}-${id}-${operation}${index?`-${index}`:''}`});if(index===0)result=sent;}
    emailSent=result.sent;
  } catch(error) { console.error('Appointment email failed',error instanceof Error?error.name:'Email error'); }
  if(historical)return {ok:true,bookingId:id,driveArchived,emailSent:false,emailSkipped:true,notificationSent:false,historical:true};
  const {notifyAgendaChange}=await import('./agenda-notification.server');
  const {patientDriveFolderUrl}=await import('./clinical-drive.server');
  const driveFolderUrl=await patientDriveFolderUrl({nom:data.lastName,prenom:data.firstName,naissance:data.birthDate});
 const docs=old?.data?existingDocs:(await context.supabase.from('patient_documents').select('kind,number').eq('booking_id',id)).data;
  const detailsParts=[
    `Motif : ${data.changeReason}`,
    ...(docs?.length?[`Documents liés (archivés dans le dossier patient) : ${docs.map(d=>`${d.kind==='invoice'?'Facture':'Reçu'} ${d.number}`).join(', ')}.`]:[]),
  ];
  const notification=await notifyAgendaChange(
    data.action==='cancel'?'annulation':old?.data?'modification':'création',
    operation,
    data.practitioner,
    data.starts,
    {
      patient:{lastName:data.lastName,firstName:data.firstName,birthDate:data.birthDate},
      details:detailsParts.join('\n'),
      driveFolderUrl,
    },
  );
  const oldPractitioner=(old?.data as {practitioner?:string}|null|undefined)?.practitioner;
  if(oldPractitioner&&oldPractitioner!==data.practitioner) await notifyAgendaChange('modification',operation+'-previous',oldPractitioner,data.starts,{patient:{lastName:data.lastName,firstName:data.firstName,birthDate:data.birthDate},details:detailsParts.join('\n'),driveFolderUrl});
  return {ok:true,bookingId:id,driveArchived,emailSent,emailSkipped:skipPatientEmail,notificationSent:notification.sent};
 }catch{throw new Error('La mise à jour Google est à vérifier. Le créneau reste réservé pour éviter un doublon ; ne recommencez pas.');}
});

/** Authenticated team slot lookup supporting Peggy, Lucie and Sophie (never widens public getSlots). */
export const getTeamLocalitySlots=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({dates:z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1).max(14),practitioner:z.enum(['peggy','lucie','sophie']).nullable(),location:z.enum(['cabinet','domicile']),postalCode:z.string().max(4).optional()}).parse(d)).handler(async({data,context})=>{
 const {data:team,error:teamError}=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
 if(teamError||!team)throw new Error('Accès équipe refusé.');
 const {data:admin}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 const {data:member}=await context.supabase.from('team_members').select('display_name').eq('user_id',context.userId).eq('active',true).maybeSingle();
 const own=member?.display_name?.toLowerCase();
 const ownId=own==='peggy'||own==='lucie'||own==='sophie'?own:null;
 const ids:('peggy'|'lucie'|'sophie')[]=admin?(data.practitioner?[data.practitioner]:['lucie','peggy','sophie']):(ownId?[ownId]:[]);
 if(!ids.length)return {byDate:{} as Record<string,{start:number;practitioner:'peggy'|'lucie'|'sophie'}[]>,error:null as string|null};
 try{
  const {freeSlotsBatch}=await import('./booking-availability.server');
  const {sectorForCode}=await import('./home-sectors');
  const {appointmentDuration}=await import('./booking-rules');
  const sector=data.location==='domicile'&&data.postalCode?sectorForCode(data.postalCode)?.slug:undefined;
  const byDate=await freeSlotsBatch(data.dates,ids,appointmentDuration(data.location),data.location,sector);
  return {byDate,error:null as string|null};
 }catch(e){
  console.error(e);
  return {byDate:{} as Record<string,{start:number;practitioner:'peggy'|'lucie'|'sophie'}[]>,error:'Les disponibilités ne peuvent pas être chargées pour le moment.'};
 }
});

/** Authenticated: ensures a private Google Drive patient folder exists right when a standalone patient fiche is saved. */
export const ensureStandalonePatientDriveFolder=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({nom:z.string().trim().min(1).max(100),prenom:z.string().trim().min(1).max(100),naissance:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).parse(d)).handler(async({data,context})=>{
 const {data:team,error}=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
 if(error||!team)throw new Error('Accès équipe refusé.');
 const {patientDriveFolderUrl}=await import('./clinical-drive.server');
 const url=await patientDriveFolderUrl(data);
 return {created:Boolean(url)};
});
// Fixed template and recipient derived from the authorized booking, never supplied by the browser.
export const resendTeamAppointmentEmail=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({bookingId:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
 const access=await context.supabase.rpc('can_access_booking',{_booking_id:data.bookingId});
 if(access.error||!access.data)throw new Error('Accès au rendez-vous refusé.');
 const row=await context.supabase.from('bookings').select(appointmentFields).eq('id',data.bookingId).single();
 if(row.error||!row.data)throw new Error('Rendez-vous inaccessible.');
 const booking=row.data;
 if(!booking.email)throw new Error('Ajoutez d’abord l’e-mail du patient et enregistrez le rendez-vous.');
 const draft=appointmentDraft(booking);
 const {sendTemplateEmail}=await import('./email-templates/send-email');
 const cancelled=booking.status==='cancelled';
 // Keep existing management links valid: do not rotate the private token on a resend.
 try{for(const extra of (booking.extra_emails??[]))await sendTemplateEmail(cancelled?'booking-update':'booking-confirmation',extra,{templateData:{firstName:booking.first_name,kind:cancelled?'annulation':undefined,summary:`${new Date(booking.starts_at).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})} avec ${booking.practitioner}`,location:draft.location==='cabinet'?'Cabinet, Eeuwfeestlaan 6, 1860 Meise':booking.address},idempotencyKey:`booking-resend-${booking.id}-${crypto.randomUUID()}`});const sentResult=await sendTemplateEmail(cancelled?'booking-update':'booking-confirmation',booking.email,{templateData:{firstName:booking.first_name,kind:cancelled?'annulation':undefined,summary:`${new Date(booking.starts_at).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})} avec ${booking.practitioner}`,location:draft.location==='cabinet'?'Cabinet, Eeuwfeestlaan 6, 1860 Meise':booking.address},idempotencyKey:`booking-resend-${booking.id}-${crypto.randomUUID()}`});if(sentResult.sent){const logged=await context.supabase.rpc('record_booking_email_resend',{_booking_id:booking.id});if(logged.error)console.error('Resend history failed');}return sentResult;}catch(error){console.error('Appointment resend failed',error instanceof Error?error.name:'Email error');throw new Error('L’e-mail n’a pas pu être envoyé. Vérifiez l’adresse puis réessayez plus tard.');}
});
/** Admin-only: permanently removes any booking (confirmed or cancelled) from the agenda and archives a trace in Drive « Suppression définitive ». */
export const purgeCancelledAppointment=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({bookingId:z.string().uuid(),reason:z.string().trim().min(1).max(500)}).parse(d)).handler(async({data,context})=>{
 const {data:admin,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 if(error||!admin)throw new Error('Suppression réservée à l’administration.');
 const purged=await context.supabase.rpc('purge_booking_admin',{_booking_id:data.bookingId,_reason:data.reason});
 if(purged.error||!purged.data)throw new Error(purged.error?.message||'Suppression définitive impossible.');
 const snapshot=purged.data as {practitioner:string;starts_at:string;location:string;last_name:string;first_name:string;birth_date:string;previous_status?:string|null;cancelled_at:string|null;change_reason:string|null;calendar_event_id?:string|null};
 let calendarRemoved=true;
 if(snapshot.calendar_event_id){try{const {deleteEvent}=await import('./google-calendar.server');await deleteEvent(snapshot.practitioner.toLowerCase(),snapshot.calendar_event_id);}catch{calendarRemoved=false;}}
 const {logPurgedBooking}=await import('./activity-drive.server');
 const logged=await logPurgedBooking({...snapshot,reason:data.reason});
 return {ok:true,calendarRemoved,logged};
});

/** Admin-only: permanently removes a grey moved-appointment card from the agenda and logs it to Drive « Suppression définitive ». */
export const purgeMovedHistoryAdmin=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({historyId:z.string().uuid(),reason:z.string().trim().min(1).max(500)}).parse(d)).handler(async({data,context})=>{
 const {data:admin,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 if(error||!admin)throw new Error('Suppression réservée à l’administration.');
 const purged=await context.supabase.rpc('purge_booking_history_admin',{_history_id:data.historyId,_reason:data.reason});
 if(purged.error||!purged.data)throw new Error(purged.error?.message||'Suppression impossible.');
 const snapshot=purged.data as {practitioner:string;old_start:string|null;new_start:string|null;last_name:string;first_name:string;birth_date:string};
 const {logPurgedMovedCard}=await import('./activity-drive.server');
 const logged=await logPurgedMovedCard({...snapshot,reason:data.reason});
 return {ok:true,logged};
});

/** Admin-only: permanently removes a Google Calendar event and archives a trace in Drive « Suppression définitive ». */
export const purgeExternalEventAdmin=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({practitioner:z.enum(['peggy','lucie','sophie']),googleEventId:z.string().min(1).max(1024),title:z.string().max(200),start:z.string().min(1).max(60),end:z.string().min(1).max(60),location:z.string().max(400).optional(),reason:z.string().trim().min(1).max(500)}).parse(d)).handler(async({data,context})=>{
 const {data:admin,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 if(error||!admin)throw new Error('Suppression réservée à l’administration.');
 const {deleteEvent}=await import('./google-calendar.server');
 await deleteEvent(data.practitioner,data.googleEventId);
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 await supabaseAdmin.from('dossier_audit').insert({actor_id:context.userId,actor_name:'Administration',action:`suppression définitive Google · ${data.practitioner} · ${data.title.slice(0,80)} · ${data.reason}`});
 const {logPurgedExternalEvent}=await import('./activity-drive.server');
 const logged=await logPurgedExternalEvent({practitioner:data.practitioner[0]?.toUpperCase()+data.practitioner.slice(1),title:data.title,start:data.start,end:data.end,...(data.location?{location:data.location}:{}),reason:data.reason});
 return {ok:true,logged};
});

/** Admin-only: permanently removes a complete patient dossier (standalone fiche and linked bookings) and archives everything into Drive « Suppression définitive ». */
export const purgePatientDossierAdmin=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({patientId:z.string().uuid().optional(),bookingId:z.string().uuid().optional(),reason:z.string().trim().min(1).max(500)}).refine(d=>!!d.patientId||!!d.bookingId,'Dossier requis.').parse(d)).handler(async({data,context})=>{
 const {data:admin,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 if(error||!admin)throw new Error('Suppression réservée à l’administration.');
 const purged=await context.supabase.rpc('purge_patient_dossier_admin',{_patient_id:(data.patientId??null) as unknown as string,_booking_id:(data.bookingId??null) as unknown as string,_reason:data.reason});
 if(purged.error||!purged.data)throw new Error(purged.error?.message||'Suppression définitive du dossier impossible.');
 const snapshot=purged.data as {identity:{last_name:string;first_name:string;birth_date:string;practitioner:string};standalone_records:unknown[];bookings:{practitioner:string;calendar_event_id?:string|null}[];dossiers:unknown[]};
 const {deleteEvent}=await import('./google-calendar.server');
 let calendarRemovedCount=0;
 for(const b of snapshot.bookings){
   if(!b.calendar_event_id)continue;
   try{await deleteEvent(b.practitioner.toLowerCase(),b.calendar_event_id);calendarRemovedCount++;}catch{}
 }
 const {logPurgedPatientDossier}=await import('./activity-drive.server');
 const logged=await logPurgedPatientDossier({...snapshot,reason:data.reason});
 return {ok:true,logged,calendarRemovedCount};
});

function refusalMessage(db:string,forced:boolean){
 if(/Zone géographique déjà engagée/i.test(db))return 'Réservation refusée : la praticienne est déjà engagée dans une autre zone géographique sur cette demi-journée. Cochez « Encodage forcé (admin) » si nécessaire.';
 if(/déjà occupée|intervalle minimum|bookings_no_overlap|travel_no_overlap/i.test(db))return forced?'Réservation refusée : conflit avec un autre rendez-vous.':'Réservation refusée : la praticienne a déjà un rendez-vous sur cette plage (intervalle minimum d’1 h 00 au cabinet ou d’1 h 15 à domicile). Cochez « Encodage forcé (admin) » pour passer outre.';
 if(/Capacité du cabinet/i.test(db))return 'Réservation refusée : le fauteuil du cabinet est déjà occupé à cette heure.';
 if(/Jour off|Aucune plage|Cabinet fermé|Tournée domicile|flexible/i.test(db))return 'Réservation refusée : hors des horaires de la praticienne. Cochez « Encodage forcé (admin) » pour l’encoder quand même.';
 return 'Réservation refusée : ce créneau est occupé ou vos horaires ne le permettent pas.';
}
