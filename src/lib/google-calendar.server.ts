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
  {
    id: "ccab181e17be343335910aecccf88b70c85673fa4e57cb025d5d52fa5fa6119d@group.calendar.google.com",
    practitioner: "sophie",
  },
] as const;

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
  location?: string;
  description?: string;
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
      return holiday;
    }),
  ];
}

export async function insertEvent(practitioner: string, body: Record<string, unknown>) {
  // Each practitioner's bookings go to her dedicated sub-calendar.
  const calendarId = PRACTITIONER_CALENDARS.find((c) => c.practitioner === practitioner)?.id;
  if (!calendarId) throw new Error("Sous-agenda introuvable");
  const res = await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    console.error(`Calendar insert failed [${res.status}]: ${text}`);
    throw new Error(`Impossible d’inscrire le rendez-vous [${res.status}]: ${text}`);
  }
  return (await res.json()) as { id: string };
}

export async function patchEvent(
  practitioner: string,
  eventId: string,
  body: Record<string, unknown>,
) {
  const calendarId = PRACTITIONER_CALENDARS.find((c) => c.practitioner === practitioner)?.id;
  if (!calendarId) throw new Error("Sous-agenda introuvable");
  const response = await fetch(
    `${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: "PATCH", headers: headers(), body: JSON.stringify(body) },
  );
  if (!response.ok) throw new Error(`La mise à jour Google a échoué [${response.status}]`);
}
