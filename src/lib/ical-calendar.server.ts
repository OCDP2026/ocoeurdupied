import { createServerOnlyFn } from "@tanstack/react-start";
import { parseIcalEvents } from "./ical-events";
import type { CalEvent } from "./google-calendar.server";

export type IcalFeedResult = { source: string; events: CalEvent[]; reason: string | null };

/** Carries a short, privacy-safe reason (never a private URL or calendar content). */
class IcalFeedError extends Error {
  constructor(message: string, readonly reason: string) {
    super(message);
  }
}

async function readFeed(url: string | undefined, practitioner: "peggy" | "lucie" | "sophie" | undefined, timeMin: string, timeMax: string, timeoutMs: number): Promise<CalEvent[]> {
  if (!url) throw new IcalFeedError("Flux iCal non configuré", "non configuré");
  const parsed = new URL(url);
  if (parsed.origin !== "https://calendar.google.com" || !parsed.pathname.startsWith("/calendar/ical/")) throw new IcalFeedError("Source iCal non autorisée", "source non autorisée");
  let response: Response;
  let text: string;
  try {
    // The Worker runtime rejects Request.cache and redirect: "error"; use "manual" and refuse redirects below.
    response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(timeoutMs), headers: { "Cache-Control": "no-cache", Accept: "text/calendar" } });
    if (response.status >= 300 && response.status < 400) throw new IcalFeedError("Redirection du flux iCal refusée", "redirection");
    if (!response.ok) throw new IcalFeedError(`Flux iCal indisponible [${response.status}]`, `HTTP ${response.status}`);
    text = await response.text();
  } catch (error) {
    if (error instanceof IcalFeedError) throw error;
    // Never log errors containing private URLs or calendar contents.
    const message = error instanceof Error ? error.message : "";
    const name = error instanceof Error ? error.name : "unknown";
    // Classify runtime incompatibilities without recording URLs or calendar contents.
    const reason = /timeout/i.test(name) || /timed? ?out/i.test(message) ? "timeout" : /redirect/i.test(message) ? "redirection" : /cache/i.test(message) ? "cache-option" : /signal|abort/i.test(message) ? "timeout" : /fetch|network/i.test(message) ? "réseau" : "runtime";
    console.error("iCal read failed", { source: practitioner ?? "central", kind: name, reason });
    throw new IcalFeedError("Lecture du flux iCal impossible", reason);
  }
  if (text.length > 10000000) throw new IcalFeedError("Flux iCal trop volumineux", "trop volumineux");
  try {
    return parseIcalEvents(text, timeMin, timeMax).map((event) => practitioner ? { ...event, practitioner } : event);
  } catch {
    throw new IcalFeedError("Le flux iCal ne peut pas être interprété de manière fiable", "parsing");
  }
}

function feeds() {
  return [
    { url: process.env["ICAL_CENTRAL_URL"], practitioner: undefined },
    { url: process.env["ICAL_PEGGY_URL"], practitioner: "peggy" as const },
    { url: process.env["ICAL_LUCIE_URL"], practitioner: "lucie" as const },
    { url: process.env["ICAL_SOPHIE_URL"], practitioner: "sophie" as const },
  ];
}

/** Fail-closed read of every feed: one unreadable feed rejects the whole read. */
export const listIcalEvents = createServerOnlyFn(async (timeMin: string, timeMax: string, timeoutMs = 15000): Promise<CalEvent[]> => {
  const results = await Promise.all(feeds().map(({ url, practitioner }) => readFeed(url, practitioner, timeMin, timeMax, timeoutMs)));
  return results.flat();
});

/** Each feed read on its own: an unreadable feed yields no events and a reason, without hiding the others. */
export const listIcalFeeds = createServerOnlyFn(async (timeMin: string, timeMax: string, timeoutMs = 15000): Promise<IcalFeedResult[]> =>
  Promise.all(feeds().map(async ({ url, practitioner }) => {
    const source = `iCal ${practitioner ?? "central"}`;
    try {
      return { source, events: await readFeed(url, practitioner, timeMin, timeMax, timeoutMs), reason: null };
    } catch (error) {
      return { source, events: [], reason: error instanceof IcalFeedError ? error.reason : "runtime" };
    }
  })));
