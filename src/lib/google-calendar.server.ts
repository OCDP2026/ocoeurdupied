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
] as const;
// Sophie has no dedicated subcalendar: her team-entered bookings are written to the main team
// calendar with her color, which listEvents already reads and attributes by color.
const WRITE_CALENDARS: { id: string; practitioner: string }[] = [
  ...PRACTITIONER_CALENDARS,
  { id: TEAM_CALENDAR, practitioner: "sophie" },
];
const writeCalendarId = (practitioner: string) => WRITE_CALENDARS.find((c) => c.practitioner === practitioner)?.id;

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

async function list(calendarId: string, timeMin: string, timeMax: string): Promise<CalEvent[]> {
  const events: CalEvent[] = [];
  let pageToken: string | undefined;
  do {
    const q = new URLSearchParams({ timeMin, timeMax, singleEvents: "true", maxResults: "2500" });
    if (pageToken) q.set("pageToken", pageToken);
    const res = await fetch(
      `${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events?${q}`,
      { headers: headers() },
    );
    if (!res.ok) {
      const body = await res.text();
      console.error(`Calendar list failed [${res.status}]: ${body}`);
      throw new Error(`Agenda indisponible [${res.status}]: ${body}`);
    }
    const json = (await res.json()) as { items?: CalEvent[]; nextPageToken?: string };
    events.push(...(json.items ?? []));
    pageToken = json.nextPageToken;
  } while (pageToken);
  return events.filter((e) => e.status !== "cancelled" && e.transparency !== "transparent");
}

export async function listEvents(timeMin: string, timeMax: string) {
  const { listIcalEvents } = await import("./ical-calendar.server");
  const [ical, main, holidays, ...individual] = await Promise.all([
    listIcalEvents(timeMin, timeMax),
    list(TEAM_CALENDAR, timeMin, timeMax),
    list(HOLIDAYS, timeMin, timeMax),
    ...PRACTITIONER_CALENDARS.map(async (c) =>
      (await list(c.id, timeMin, timeMax)).map((e) => ({ ...e, practitioner: c.practitioner })),
    ),
  ]);
  // Holidays block everyone: strip any color.
  const google = [...main, ...individual.flat()];
  // Prefer live API occurrences (iCal omits colors); unmatched feed events block conservatively.
  const extra = ical.filter(
    (event) =>
      !google.some(
        (candidate) =>
          candidate.iCalUID === event.iCalUID &&
          candidate.practitioner === event.practitioner &&
          ((candidate.start.date === event.start.date && event.start.date) ||
            (candidate.start.dateTime &&
              event.start.dateTime &&
              Date.parse(candidate.start.dateTime) === Date.parse(event.start.dateTime))),
      ),
  );
  return [
    ...google,
    ...extra,
    ...holidays.map((h) => {
      const { colorId: _color, ...holiday } = h;
      return { ...holiday, holiday: true };
    }),
  ];
}

export async function insertEvent(practitioner: string, body: Record<string, unknown>) {
  // Each practitioner's bookings go to her dedicated sub-calendar.
  const calendarId = writeCalendarId(practitioner);
  if (!calendarId) throw new Error("Sous-agenda introuvable");
  const res = await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events${body['attachments']?'?supportsAttachments=true':''}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(typeof body['description'] === "string" ? {...body,description:`[Coordonnées ÔCDP]\n${body['description']}\n[Fin coordonnées ÔCDP]`} : body),
  });
  if (!res.ok) {
    const text = await res.text();
      console.error(`Calendar insert failed [${res.status}]`);
      throw new Error(`Impossible d’inscrire le rendez-vous [${res.status}]`);
  }
  return (await res.json()) as { id: string };
}

export async function patchEvent(
  practitioner: string,
  eventId: string,
  body: Record<string, unknown>,
) {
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
}
export async function copyMovedEvent(source:string,eventId:string,target:string,body:Record<string,unknown>) {
  const calendarId=writeCalendarId(source);
  if(!calendarId)throw new Error('Sous-agenda introuvable');
  const response=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,{headers:headers()});
  if(!response.ok)throw new Error(`Lecture Google impossible [${response.status}]`);
  const original=await response.json() as {description?:string;attachments?:unknown[]};
  const notes=(original.description??'').replace(/\n?\[Coordonnées ÔCDP\][\s\S]*?\[Fin coordonnées ÔCDP\]\n?/g,'').trim();
  const event=await insertEvent(target,{...body,transparency:'opaque',description:[notes,body['description']].filter(Boolean).join('\n\n'),...(original.attachments?{attachments:original.attachments}:{})});
  return event.id;
}
/** Admin-only purge of a cancelled booking's event; a missing event counts as already removed. */
export async function deleteEvent(practitioner:string,eventId:string){
  const calendarId=writeCalendarId(practitioner);
  if(!calendarId)throw new Error('Sous-agenda introuvable');
  const response=await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,{method:'DELETE',headers:headers()});
  if(!response.ok&&response.status!==404&&response.status!==410){await response.text();throw new Error(`Suppression Google impossible [${response.status}]`);}
}
