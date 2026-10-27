const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_calendar/calendar/v3";
const HOLIDAYS = "fr.be#holiday@group.v.calendar.google.com";

function headers() {
  const lovable = process.env["LOVABLE_API_KEY"];
  const cal = process.env["GOOGLE_CALENDAR_API_KEY"];
  if (!lovable || !cal) throw new Error("Agenda non connecté");
  return { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": cal, "Content-Type": "application/json" };
}

export type CalEvent = {
  id: string;
  colorId?: string;
  status?: string;
  transparency?: string;
  start: { date?: string; dateTime?: string };
  end: { date?: string; dateTime?: string };
};

async function list(calendarId: string, timeMin: string, timeMax: string): Promise<CalEvent[]> {
  const q = new URLSearchParams({ timeMin, timeMax, singleEvents: "true", maxResults: "250" });
  const res = await fetch(`${GATEWAY_URL}/calendars/${encodeURIComponent(calendarId)}/events?${q}`, { headers: headers() });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Calendar list failed [${res.status}]: ${body}`);
    throw new Error(`Agenda indisponible [${res.status}]`);
  }
  const json = (await res.json()) as { items?: CalEvent[] };
  return (json.items ?? []).filter((e) => e.status !== "cancelled" && e.transparency !== "transparent");
}

export async function listEvents(timeMin: string, timeMax: string) {
  const [main, holidays] = await Promise.all([list("primary", timeMin, timeMax), list(HOLIDAYS, timeMin, timeMax).catch(() => [])]);
  // Holidays block everyone: strip any color.
  return [...main, ...holidays.map((h) => ({ ...h, colorId: undefined }))];
}

export async function insertEvent(body: Record<string, unknown>) {
  const res = await fetch(`${GATEWAY_URL}/calendars/primary/events`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  if (!res.ok) {
    const text = await res.text();
    console.error(`Calendar insert failed [${res.status}]: ${text}`);
    throw new Error(`Impossible d’inscrire le rendez-vous [${res.status}]`);
  }
  return (await res.json()) as { id: string };
}
