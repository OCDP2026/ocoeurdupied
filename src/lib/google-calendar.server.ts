import { deduplicateCalendarOccurrences, isCalendarUnavailability, sameCalendarOccurrence } from "./external-calendar-policy";
import { availabilityEventId, availabilityGoogleBody, isAvailabilityMirror, type DatedWindow } from './availability-calendar';
import { CALENDAR_REASSIGNED_MARKER,supersededCalendarCopy } from './calendar-assignment';
const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_calendar/calendar/v3";
const HOLIDAYS = "fr.be#holiday@group.v.calendar.google.com";
const TEAM_CALENDAR = "agenda.ocdp@gmail.com";
const PRACTITIONER_CALENDARS = [
  {
    id: "754f35a647c7e721fa31ea48d915636b0902217dd2b28727ab010ab5fdae152f@group.calendar.google.com",
    practitioner: "lucie",
  },
  {
    id: "e0fb21e5619fbb2ffbaeb17707be29e77d21dde48ef925620c75eed3c6da72eb@group.calendar.google.com",
    practitioner: "peggy",
  },
  // Sophie's own Google calendar (sophielincz.ocdp@gmail.com), never shown on the public site.
  { id: "sophielincz.ocdp@gmail.com", practitioner: "sophie" },
] as const;
const WRITE_CALENDARS: readonly { id: string; practitioner: string }[] = PRACTITIONER_CALENDARS;
const writeCalendarId = (practitioner: string) => WRITE_CALENDARS.find((c) => c.practitioner === practitioner)?.id;

const MIRROR = "ocdp";
export async function calendarMirrorId(eventId:string) {
  if(/^[0-9a-v]{5,1020}$/.test(eventId))return eventId+MIRROR;
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(eventId));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')+MIRROR;
}
/** Sophie's bookings are mirrored into the team calendar (agenda.ocdp) so they appear there too. */
async function syncMirror(practitioner: string, eventId: string) {
  if (practitioner !== "sophie") return true;
  try {
    const src = await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent("sophielincz.ocdp@gmail.com")}/events/${encodeURIComponent(eventId)}`, { headers: headers() });
    if (!src.ok) return false;
    const e = (await src.json()) as Record<string, unknown>;
    const body = { summary: e["summary"], description: e["description"], location: e["location"], start: e["start"], end: e["end"], colorId: e["colorId"], transparency: e["transparency"], status: e["status"] === "cancelled" ? "cancelled" : "confirmed" };
    const id = await calendarMirrorId(eventId);
    const base = `${GATEWAY_URL}/calendars/${encodeURIComponent(TEAM_CALENDAR)}/events`;
    const put = await fetch(`${base}/${id}`, { method: "PUT", headers: headers(), body: JSON.stringify(body) });
    if (put.status === 404) {
      const post = await fetch(base, { method: "POST", headers: headers(), body: JSON.stringify({ ...body, id }) });
      if (!post.ok) console.error(`Team mirror insert failed [${post.status}]: ${await post.text()}`);
      return post.ok;
    } else if (!put.ok) console.error(`Team mirror update failed [${put.status}]: ${await put.text()}`);
    return put.ok;
  } catch (error) {
    console.error("Team mirror failed", error instanceof Error ? error.message : error);
    return false;
  }
}

export function hasBookingCalendar(practitioner: string) {
  return Boolean(writeCalendarId(practitioner));
}

function headers() {
  const lovable = process.env["LOVABLE_API_KEY"];
  const cal = process.env["GOOGLE_CALENDAR_API_KEY"];
  if (!lovable || !cal) throw new Error("Agenda non connecté");
  return {
    Authorization: `Bearer ${lovable}`,
    "X-Connection-Api-Key": cal,
    "Content-Type": "application/json",
  };
}

export type CalEvent = {
  id: string;
  iCalUID?: string;
  calendarId?: string;
  etag?: string;
  colorId?: string;
  status?: string;
  transparency?: string;
  practitioner?: "lucie" | "peggy" | "sophie";
  holiday?: boolean;
  location?: string;
  description?: string;
  summary?: string;
  start: { date?: string; dateTime?: string };
  end: { date?: string; dateTime?: string };
};

async function list(calendarId: string, timeMin: string, timeMax: string, query?: string, includeCancelled = false, includeGreyTransparent = false): Promise<CalEvent[]> {
  const events: CalEvent[] = [];
  let pageToken: string | undefined;
  do {
    const q = new URLSearchParams({ timeMin, timeMax, singleEvents: "true", maxResults: "2500" });
    if (query) q.set("q", query);
    if (includeCancelled) q.set("showDeleted", "true");
    if (pageToken) q.set("pageToken", pageToken);
    // Retry briefly on rate limits and transient errors: the booking page reads several days in parallel.
    let res = await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events?${q}`, { headers: headers() });
    for (let attempt = 1; attempt <= 3 && (res.status === 429 || res.status >= 500); attempt++) {
      await new Promise((r) => setTimeout(r, 400 * attempt + Math.floor(Math.random() * 300)));
      res = await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events?${q}`, { headers: headers() });
    }
    if (!res.ok) {
      const body = await res.text();
      console.error(`Calendar list failed [${res.status}]: ${body}`);
      throw new Error(`Agenda indisponible [${res.status}]: ${body}`);
    }
    const json = (await res.json()) as { items?: CalEvent[]; nextPageToken?: string };
    events.push(...(json.items ?? []).map(e=>({...e,calendarId})));
    pageToken = json.nextPageToken;
  } while (pageToken);
  return events.filter((e) => (includeCancelled || e.status !== "cancelled") && (e.transparency !== "transparent" || (includeGreyTransparent && e.colorId === "8")));
}

type CalendarReadMode = 'strict' | 'partial' | 'lookup';
type PractitionerKey = (typeof PRACTITIONER_CALENDARS)[number]['practitioner'];
async function readCalendarSources(timeMin: string, timeMax: string, mode: CalendarReadMode, includeGreyTransparent = false) {
  const icalSource = await import("./ical-calendar.server");
  const { googleFailureReason, recordSourceFailures } = await import("./availability-source-log.server");
  const failed: { source: string; reason: string }[] = [];
  // Slot searches read each iCal feed on its own: an unreadable feed is skipped and journalled, never fatal.
  const icalRead = mode === 'lookup'
    ? icalSource.listIcalFeeds(timeMin, timeMax, 8000).then((feeds) => {
        for (const feed of feeds) if (feed.reason) failed.push({ source: feed.source, reason: feed.reason });
        return feeds.flatMap((feed) => feed.events);
      })
    : icalSource.listIcalEvents(timeMin, timeMax, mode === 'partial' ? 6000 : 15000);
  const names = ['iCal', 'Google central', 'Google jours fériés', ...PRACTITIONER_CALENDARS.map((c) => `Google ${c.practitioner}`)];
  const sources = await Promise.allSettled([
    icalRead,
    list(TEAM_CALENDAR, timeMin, timeMax, undefined, false, includeGreyTransparent),
    list(HOLIDAYS, timeMin, timeMax),
    ...PRACTITIONER_CALENDARS.map(async (c) =>
      (await list(c.id, timeMin, timeMax, undefined, false, includeGreyTransparent)).map((e) => ({ ...e, practitioner: c.practitioner })),
    ),
  ]);
  const failures = sources.filter(source => source.status === 'rejected');
  sources.forEach((source, index) => {
    if (source.status === 'rejected') failed.push({ source: names[index] ?? 'agenda', reason: index === 0 ? 'lecture impossible' : googleFailureReason(source.reason) });
  });
  await recordSourceFailures(failed);
  // Confirmations remain fail-closed; team display keeps the readable sources with an explicit warning.
  if (failures.length && mode === 'strict') throw new Error('Certains agendas ne peuvent pas être lus. Réservation interrompue.');
  // The central agenda carries days off and meetings for everyone: without it no slot can be advertised safely.
  if (mode === 'lookup' && sources[1]?.status === 'rejected') throw new Error('Agenda central illisible. Disponibilités interrompues.');
  // A practitioner whose own Google agenda is unreachable gets no slots; her colleagues keep theirs.
  const unavailable = new Set<PractitionerKey>();
  PRACTITIONER_CALENDARS.forEach((c, index) => { if (sources[index + 3]?.status === 'rejected') unavailable.add(c.practitioner); });
  const [ical = [], main = [], holidays = [], ...individual] = sources.map(source => source.status === 'fulfilled' ? source.value : []);
  // Sophie's calendar is personal: keep only bookings written by the site, and hide her mirrors in the team calendar.
  const flat = individual.flat();
  const others = new Set([...main, ...flat.filter((e) => e.practitioner !== "sophie")].map((e) => e.iCalUID ?? e.id));
  const sophieMirrors = new Set(await Promise.all(flat.filter((e) => e.practitioner === "sophie").map((e) => calendarMirrorId(e.id))));
  const google = [
    ...main.filter((e) => !supersededCalendarCopy(e,flat)&&!sophieMirrors.has(e.id)),
    ...flat.filter((e) => !supersededCalendarCopy(e,flat)&&(e.practitioner !== "sophie" || ((!others.has(e.iCalUID ?? e.id)||(e.description??'').includes(CALENDAR_REASSIGNED_MARKER)) && ((e.description ?? "").includes("[Coordonnées ÔCDP]") || isAvailabilityMirror(e.id,e.iCalUID))))),
  ];
  // Prefer live API occurrences (iCal omits colors); unmatched feed events block conservatively.
  const extra = ical.filter(
    (event) =>
      // Sophie's feed is her personal calendar: only site bookings count there.
      (event.practitioner !== "sophie" || (event.description ?? "").includes("[Coordonnées ÔCDP]") || isAvailabilityMirror(event.id,event.iCalUID)) &&
      !(event.id ?? "").endsWith(MIRROR) && !(event.iCalUID ?? "").split("@")[0]?.endsWith(MIRROR) &&
      !google.some(
        (candidate) =>
          candidate.iCalUID === event.iCalUID &&
          candidate.practitioner === event.practitioner &&
          ((candidate.start.date === event.start.date && event.start.date) ||
            (candidate.start.dateTime &&
              event.start.dateTime &&
              Date.parse(candidate.start.dateTime) === Date.parse(event.start.dateTime))),
      ),
  ).filter(event=>!supersededCalendarCopy(event,google));
  const events = [
    ...google,
    ...extra,
    ...holidays.map((h) => {
      const { colorId: _color, ...holiday } = h;
      return { ...holiday, holiday: true };
    }),
  ];
  return { events: deduplicateCalendarOccurrences(events), unavailable, error: failures.length ? 'Affichage partiel : une source d’agenda ne peut pas être lue. Les rendez-vous des agendas accessibles restent affichés.' : '' };
}

/** Uncached fail-closed read, for checks made right before a write. */
export async function listEventsFresh(timeMin: string, timeMax: string) {
  return (await readCalendarSources(timeMin, timeMax, 'strict')).events;
}
const BOOKING_EVENTS_CACHE_TTL_MS = 30_000;
const bookingEventsCache = new Map<string, { expiresAt: number; value: CalEvent[] }>();
const bookingEventsInFlight = new Map<string, Promise<CalEvent[]>>();
/** Confirmation re-reads live calendars rather than the 30 s search cache. */
export function clearBookingEventsCache() {
  bookingEventsCache.clear();
  lookupEventsCache.clear();
}
/** Fail-closed read for scheduling, shared between the parallel requests of one search (same window, 30 s). */
export async function listEvents(timeMin: string, timeMax: string) {
  const key = `${timeMin}|${timeMax}`;
  const cached = bookingEventsCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const pending = bookingEventsInFlight.get(key);
  if (pending) return pending;
  const request = (async () => {
    try {
      return (await readCalendarSources(timeMin, timeMax, 'strict')).events;
    } catch {
      // One calm retry before failing closed: a single slow source should not hide the whole agenda.
      await new Promise((r) => setTimeout(r, 800));
      return (await readCalendarSources(timeMin, timeMax, 'strict')).events;
    }
  })()
    .then((value) => {
      if (bookingEventsCache.size >= 48) bookingEventsCache.clear();
      bookingEventsCache.set(key, { expiresAt: Date.now() + BOOKING_EVENTS_CACHE_TTL_MS, value });
      return value;
    })
    .finally(() => bookingEventsInFlight.delete(key));
  bookingEventsInFlight.set(key, request);
  return request;
}

type LookupRead = { events: CalEvent[]; unavailable: Set<PractitionerKey> };
const lookupEventsCache = new Map<string, { expiresAt: number; value: LookupRead }>();
const lookupEventsInFlight = new Map<string, Promise<LookupRead>>();
/**
 * Read for showing available slots only, never for confirming one: an unreadable iCal feed or holiday
 * calendar is skipped and journalled, and an unreachable practitioner agenda only removes her slots.
 */
export async function listEventsForLookup(timeMin: string, timeMax: string): Promise<LookupRead> {
  const key = `${timeMin}|${timeMax}`;
  const cached = lookupEventsCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const pending = lookupEventsInFlight.get(key);
  if (pending) return pending;
  const read = async () => {
    const { events, unavailable } = await readCalendarSources(timeMin, timeMax, 'lookup');
    return { events, unavailable };
  };
  const request = read()
    .catch(async () => {
      await new Promise((r) => setTimeout(r, 800));
      return read();
    })
    .then((value) => {
      if (lookupEventsCache.size >= 48) lookupEventsCache.clear();
      // A read with a missing practitioner agenda is kept only briefly so she reappears as soon as it answers.
      lookupEventsCache.set(key, { expiresAt: Date.now() + (value.unavailable.size ? 5_000 : BOOKING_EVENTS_CACHE_TTL_MS), value });
      return value;
    })
    .finally(() => lookupEventsInFlight.delete(key));
  lookupEventsInFlight.set(key, request);
  return request;
}

const TEAM_EVENTS_CACHE_TTL_MS = 20_000;
const teamEventsCache = new Map<string, { expiresAt: number; value: { events: CalEvent[]; error: string } }>();
const teamEventsInFlight = new Map<string, Promise<{ events: CalEvent[]; error: string }>>();
function clearTeamEventsCache() {
  teamEventsCache.clear();
  bookingEventsCache.clear();
  lookupEventsCache.clear();
}
export async function listTeamEvents(timeMin: string, timeMax: string) {
  const key = `${timeMin}|${timeMax}`;
  const now = Date.now();
  const cached = teamEventsCache.get(key);
  if (cached && cached.expiresAt > now) return cached.value;
  const pending = teamEventsInFlight.get(key);
  if (pending) return pending;
  const request = readCalendarSources(timeMin, timeMax, 'partial', true)
    .then(value => {
      if (teamEventsCache.size >= 24) teamEventsCache.clear();
      teamEventsCache.set(key, { expiresAt: Date.now() + TEAM_EVENTS_CACHE_TTL_MS, value });
      return value;
    })
    .finally(() => {
      teamEventsInFlight.delete(key);
    });
  teamEventsInFlight.set(key, request);
  return request;
}

/** Idempotent mirror of a saved dated off window, never an extra patient reservation. */
export async function syncAvailabilityWindow(practitioner:string,w:DatedWindow) {
  clearTeamEventsCache();
  const calendarId=writeCalendarId(practitioner);if(!calendarId)throw new Error('Agenda introuvable.');
  const id=availabilityEventId(w.id), base=`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events`;
  const existing=await fetch(`${base}/${id}`,{headers:headers()});
  if(!existing.ok&&existing.status!==404&&existing.status!==410)throw new Error(`Lecture Google impossible [${existing.status}]: ${await existing.text()}`);
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date());
  const body=availabilityGoogleBody(practitioner,w,today);
  if(!w.active||w.kind!=='indisponible'||!body||w.sectors.length){
    if(existing.ok){const r=await fetch(`${base}/${id}`,{method:'DELETE',headers:headers()});if(!r.ok&&r.status!==410)throw new Error(`Retrait Google impossible [${r.status}]: ${await r.text()}`);}
    return {synced:false};
  }
  let r=await fetch(existing.ok?`${base}/${id}`:base,{method:existing.ok?'PATCH':'POST',headers:headers(),body:JSON.stringify(existing.ok?body:{...body,id})});
  if(r.status===409)r=await fetch(`${base}/${id}`,{method:'PATCH',headers:headers(),body:JSON.stringify(body)});
  if(!r.ok)throw new Error(`Enregistrement Google impossible [${r.status}]: ${await r.text()}`);
  return {synced:true};
}

export async function insertEvent(practitioner: string, body: Record<string, unknown>) {
  clearTeamEventsCache();
  // Each practitioner's bookings go to her dedicated sub-calendar.
  const calendarId = writeCalendarId(practitioner);
  if (!calendarId) throw new Error("Sous-agenda introuvable");
  const res = await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events${body['attachments']?'?supportsAttachments=true':''}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(typeof body['description'] === "string" && !body['description'].includes('[Coordonnées ÔCDP]') ? {...body,description:`[Coordonnées ÔCDP]\n${body['description']}\n[Fin coordonnées ÔCDP]`} : body),
  });
  if (!res.ok) {
    const text = await res.text();
      console.error(`Calendar insert failed [${res.status}]`);
      throw new Error(`Impossible d’inscrire le rendez-vous [${res.status}]`);
  }
  const created = (await res.json()) as { id: string };
  await syncMirror(practitioner, created.id);
  return created;
}

export async function patchEvent(
  practitioner: string,
  eventId: string,
  body: Record<string, unknown>,
) {
  clearTeamEventsCache();
  const calendarId = writeCalendarId(practitioner);
  if (!calendarId) throw new Error("Sous-agenda introuvable");
  const eventUrl = `${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`;
  if (typeof body['description'] === 'string') {
    const existing = await fetch(eventUrl, {headers:headers()});
    if (!existing.ok) throw new Error(`Lecture Google impossible [${existing.status}]`);
    const event = await existing.json() as {description?:string};
    const notes = (event.description ?? '').replace(/\n?\[Coordonnées ÔCDP\][\s\S]*?\[Fin coordonnées ÔCDP\]\n?/g, '').trim();
    body = {...body, description: [notes, `[Coordonnées ÔCDP]\n${body['description']}\n[Fin coordonnées ÔCDP]`].filter(Boolean).join('\n\n')};
  }
  const response = await fetch(
    eventUrl,
    { method: "PATCH", headers: headers(), body: JSON.stringify(body) },
  );
  if (!response.ok) throw new Error(`La mise à jour Google a échoué [${response.status}]`);
  await syncMirror(practitioner, eventId);
}
export async function copyMovedEvent(source:string,eventId:string,target:string,body:Record<string,unknown>) {
  clearTeamEventsCache();
  const calendarId=writeCalendarId(source);
  if(!calendarId)throw new Error('Sous-agenda introuvable');
  const response=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,{headers:headers()});
  if(!response.ok)throw new Error(`Lecture Google impossible [${response.status}]`);
  const original=await response.json() as {description?:string;attachments?:unknown[]};
  const notes=(original.description??'').replace(/\n?\[Coordonnées ÔCDP\][\s\S]*?\[Fin coordonnées ÔCDP\]\n?/g,'').trim();
  const event=await insertEvent(target,{...body,transparency:'opaque',description:[notes,typeof body['description']==='string'?`[Coordonnées ÔCDP]\n${body['description']}\n[Fin coordonnées ÔCDP]`:null].filter(Boolean).join('\n\n'),...(original.attachments?{attachments:original.attachments}:{})});
  return event.id;
}
/** Admin-only purge of a cancelled booking's event; a missing event counts as already removed. */
export async function deleteEvent(practitioner:string,eventId:string){
  clearTeamEventsCache();
  const calendarId=writeCalendarId(practitioner);
  if(!calendarId)throw new Error('Sous-agenda introuvable');
  const response=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,{method:'DELETE',headers:headers()});
  if(!response.ok&&response.status!==404&&response.status!==410){await response.text();throw new Error(`Suppression Google impossible [${response.status}]`);}
  if(practitioner==='sophie')await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(TEAM_CALENDAR)}/events/${encodeURIComponent(await calendarMirrorId(eventId))}`,{method:'DELETE',headers:headers()}).catch(()=>undefined);
}

/** Search existing provider reservations; never creates patient records. */
export async function searchCalendarEvents(query: string, practitioner?: string) {
  const min = new Date(Date.now() - 366 * 86400000).toISOString();
  const max = new Date(Date.now() + 366 * 86400000).toISOString();
  const sources = PRACTITIONER_CALENDARS.filter(c=>!practitioner || c.practitioner === practitioner);
  const rows = await Promise.all(sources.map(async c=>(await list(c.id,min,max,query,true,true)).map(e=>({...e,practitioner:c.practitioner}))));
  return deduplicateCalendarOccurrences(rows.flat().filter(e=>e.practitioner!=='sophie'||(e.description??'').includes('[Coordonnées ÔCDP]')||isAvailabilityMirror(e.id,e.iCalUID)));
}
/** An atomic Google ownership transfer keeps the same time, notes, attendees and attachments. */
export async function reassignCalendarEvent(source:string,target:string,eventId:string,expectedStart:string,expectedEnd:string,colorId:string) {
  clearTeamEventsCache();
  const event=await getCalendarEvent(source,eventId);
  if(source===target||event.status==='cancelled'||isCalendarUnavailability(event.summary??'')||!event.start.dateTime||!event.end.dateTime)throw new Error('Ce rendez-vous ne peut pas être réattribué.');
  if(Date.parse(event.start.dateTime)!==Date.parse(expectedStart)||Date.parse(event.end.dateTime)!==Date.parse(expectedEnd))throw new Error('Le rendez-vous a changé. Rechargez l’agenda.');
  const destination=writeCalendarId(target);
  if(!destination||!event.calendarId||!event.etag)throw new Error('Réattribution non vérifiable. Rechargez l’agenda.');
  const response=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(event.calendarId)}/events/${encodeURIComponent(eventId)}/move?${new URLSearchParams({destination,sendUpdates:'none'})}`,{method:'POST',headers:{...headers(),'If-Match':event.etag}});
  if(!response.ok)throw new Error(`Le transfert Google a été refusé [${response.status}]. Le rendez-vous d’origine est conservé.`);
  const moved=await response.json() as CalEvent;
  const movedId=moved.id||eventId;
  const description=[event.description,...((event.description??'').includes('[Coordonnées ÔCDP]')?[]:['[Coordonnées ÔCDP]\nRendez-vous réattribué par Admin.\n[Fin coordonnées ÔCDP]']),...((event.description??'').includes(CALENDAR_REASSIGNED_MARKER)?[]:[CALENDAR_REASSIGNED_MARKER])].filter(Boolean).join('\n\n');
  const patch=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(destination)}/events/${encodeURIComponent(movedId)}`,{method:'PATCH',headers:{...headers(),...(moved.etag?{'If-Match':moved.etag}:{})},body:JSON.stringify({colorId,description})});
  if(source==='sophie')await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(TEAM_CALENDAR)}/events/${encodeURIComponent(await calendarMirrorId(eventId))}`,{method:'DELETE',headers:headers()});
  if(!patch.ok)return repairReassignedCalendarEvent(target,movedId,colorId,expectedStart,expectedEnd);
  const mirrorSynced=await syncMirror(target,movedId);
  return {id:movedId,colorUpdated:patch.ok,colorStatus:patch.status,mirrorSynced,title:(event.summary??'Rendez-vous').split(/\s*\/\s*(?:Phone|Email):/i)[0]??'Rendez-vous'};
}
/** Updates a live Google Agenda appointment (practitioner transfer, time and/or location) while preserving notes and attachments. */
export async function updateCalendarAppointment(
  source: string,
  target: string,
  eventId: string,
  opts: {
    expectedStart: string;
    expectedEnd: string;
    start: string;
    end: string;
    location?: string | undefined;
    colorId: string;
  },
) {
  clearTeamEventsCache();
  const event = await getCalendarEvent(source, eventId);
  if (event.status === 'cancelled' || isCalendarUnavailability(event.summary ?? '') || !event.start.dateTime || !event.end.dateTime) {
    throw new Error('Ce rendez-vous ne peut pas être modifié.');
  }
  if (Date.parse(event.start.dateTime) !== Date.parse(opts.expectedStart) || Date.parse(event.end.dateTime) !== Date.parse(opts.expectedEnd)) {
    throw new Error('Le rendez-vous a changé. Rechargez l’agenda.');
  }
  const destination = writeCalendarId(target);
  if (!destination || !event.calendarId || !event.etag) {
    throw new Error('Modification non vérifiable. Rechargez l’agenda.');
  }

  let activeId = eventId;
  let activeEtag = event.etag;
  const movedPractitioner = source !== target;

  if (movedPractitioner) {
    const moveRes = await fetch(
      `${GATEWAY_URL}/calendars/${encodeURIComponent(event.calendarId)}/events/${encodeURIComponent(eventId)}/move?${new URLSearchParams({ destination, sendUpdates: 'none' })}`,
      { method: 'POST', headers: { ...headers(), 'If-Match': event.etag } },
    );
    if (!moveRes.ok) {
      throw new Error(`Le transfert Google a été refusé [${moveRes.status}]. Le rendez-vous d’origine est conservé.`);
    }
    const moved = (await moveRes.json()) as CalEvent;
    activeId = moved.id || eventId;
    if (moved.etag) activeEtag = moved.etag;
    if (source === 'sophie') {
      await fetch(
        `${GATEWAY_URL}/calendars/${encodeURIComponent(TEAM_CALENDAR)}/events/${encodeURIComponent(await calendarMirrorId(eventId))}`,
        { method: 'DELETE', headers: headers() },
      );
    }
  }

  const patchBody: Record<string, unknown> = {};
  const timeChanged = Date.parse(opts.start) !== Date.parse(opts.expectedStart) || Date.parse(opts.end) !== Date.parse(opts.expectedEnd);
  if (timeChanged) {
    patchBody['start'] = { dateTime: opts.start, timeZone: 'Europe/Brussels' };
    patchBody['end'] = { dateTime: opts.end, timeZone: 'Europe/Brussels' };
  }
  if (opts.location !== undefined) {
    patchBody['location'] = opts.location;
  }
  if (movedPractitioner) {
    patchBody['colorId'] = opts.colorId;
    patchBody['description'] = [
      event.description,
      ...((event.description ?? '').includes('[Coordonnées ÔCDP]') ? [] : ['[Coordonnées ÔCDP]\nRendez-vous réattribué.\n[Fin coordonnées ÔCDP]']),
      ...((event.description ?? '').includes(CALENDAR_REASSIGNED_MARKER) ? [] : [CALENDAR_REASSIGNED_MARKER]),
    ].filter(Boolean).join('\n\n');
  }

  let colorUpdated = true;
  let colorStatus = 200;
  if (Object.keys(patchBody).length > 0) {
    const patchRes = await fetch(
      `${GATEWAY_URL}/calendars/${encodeURIComponent(destination)}/events/${encodeURIComponent(activeId)}`,
      { method: 'PATCH', headers: { ...headers(), ...(activeEtag ? { 'If-Match': activeEtag } : {}) }, body: JSON.stringify(patchBody) },
    );
    if (!patchRes.ok) {
      if (movedPractitioner && !timeChanged && opts.location === undefined) {
        return repairReassignedCalendarEvent(target, activeId, opts.colorId, opts.expectedStart, opts.expectedEnd);
      }
      throw new Error(`La mise à jour Google a échoué [${patchRes.status}]. Rechargez l’agenda.`);
    }
    colorUpdated = patchRes.ok;
    colorStatus = patchRes.status;
  }

  const mirrorSynced = await syncMirror(target, activeId);
  return {
    id: activeId,
    colorUpdated,
    colorStatus,
    mirrorSynced,
    title: (event.summary ?? 'Rendez-vous').split(/\s*\/\s*(?:Phone|Email):/i)[0] ?? 'Rendez-vous',
  };
}
export async function repairReassignedCalendarEvent(target:string,eventId:string,colorId:string,expectedStart:string,expectedEnd:string) {
  clearTeamEventsCache();
  const event=await getCalendarEvent(target,eventId);
  if(event.status==='cancelled'||Date.parse(event.start.dateTime??'')!==Date.parse(expectedStart)||Date.parse(event.end.dateTime??'')!==Date.parse(expectedEnd))throw new Error('Le rendez-vous transféré a changé. Rechargez l’agenda.');
  const description=[event.description,...((event.description??'').includes('[Coordonnées ÔCDP]')?[]:['[Coordonnées ÔCDP]\nRendez-vous réattribué par Admin.\n[Fin coordonnées ÔCDP]']),...((event.description??'').includes(CALENDAR_REASSIGNED_MARKER)?[]:[CALENDAR_REASSIGNED_MARKER])].filter(Boolean).join('\n\n');
  const response=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(event.calendarId??'')}/events/${encodeURIComponent(event.id)}`,{method:'PATCH',headers:{...headers(),...(event.etag?{'If-Match':event.etag}:{})},body:JSON.stringify({colorId,description})});
  const mirrorSynced=await syncMirror(target,event.id);
  return {id:event.id,colorUpdated:response.ok,colorStatus:response.status,mirrorSynced,title:(event.summary??'Rendez-vous').split(/\s*\/\s*(?:Phone|Email):/i)[0]??'Rendez-vous'};
}
export async function getCalendarEvent(practitioner: string, eventId: string): Promise<CalEvent> {
  const id=writeCalendarId(practitioner);
  if (!id || (practitioner !== 'peggy' && practitioner !== 'lucie' && practitioner !== 'sophie')) throw new Error('Agenda introuvable.');
  const r=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}`,{headers:headers()});
  if(!r.ok)throw new Error(`Lecture Google impossible [${r.status}]: ${await r.text()}`);
  return {...await r.json() as CalEvent,calendarId:id,practitioner};
}
export async function updateCalendarUnavailability(practitioner: string, eventId: string, start: string, end: string, expectedStart: string, expectedEnd: string, allDay=false) {
  clearTeamEventsCache();
  const event=await getCalendarEvent(practitioner,eventId);
  if(allDay){
    if(!isCalendarUnavailability(event.summary??'') || event.status==='cancelled' || !event.start.date)throw new Error('Seules les indisponibilités peuvent être modifiées ici.');
    if(event.start.date!==expectedStart||event.end.date!==expectedEnd)throw new Error('Cette plage a changé. Rechargez l’agenda avant de la modifier.');
    const from=new Date(`${expectedStart}T00:00:00Z`).getTime()-2*86400000, to=new Date(`${expectedEnd}T00:00:00Z`).getTime()+2*86400000;
    const copies=(await list(event.calendarId??'',new Date(from).toISOString(),new Date(to).toISOString())).filter(e=>sameCalendarOccurrence({...e,practitioner},event));
    for(const copy of copies){
      const r=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(event.calendarId??'')}/events/${encodeURIComponent(copy.id)}`,{method:'PATCH',headers:{...headers(),...(copy.etag?{'If-Match':copy.etag}:{})},body:JSON.stringify({start:{date:start,dateTime:null},end:{date:end,dateTime:null}})});
      if(!r.ok)throw new Error(`Modification Google interrompue [${r.status}]: ${await r.text()}. Rechargez l’agenda.`);
    }
    return {updated:copies.length};
  }
  if(!isCalendarUnavailability(event.summary??'') || event.status==='cancelled')throw new Error('Seules les indisponibilités peuvent être modifiées ici.');
  if(Date.parse(event.start.dateTime??'')!==Date.parse(expectedStart)||Date.parse(event.end.dateTime??'')!==Date.parse(expectedEnd))throw new Error('Cette plage a changé. Rechargez l’agenda avant de la modifier.');
  const copies=(await list(event.calendarId??'',new Date(Date.parse(expectedStart)-86400000).toISOString(),new Date(Date.parse(expectedEnd)+86400000).toISOString())).filter(e=>sameCalendarOccurrence({...e,practitioner},event));
  for(const copy of copies){
    const r=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(event.calendarId??'')}/events/${encodeURIComponent(copy.id)}`,{method:'PATCH',headers:{...headers(),...(copy.etag?{'If-Match':copy.etag}:{})},body:JSON.stringify({start:{dateTime:start,timeZone:'Europe/Brussels'},end:{dateTime:end,timeZone:'Europe/Brussels'}})});
    if(!r.ok)throw new Error(`Modification Google interrompue [${r.status}]: ${await r.text()}. Rechargez l’agenda.`);
  }
  return {updated:copies.length};
}
