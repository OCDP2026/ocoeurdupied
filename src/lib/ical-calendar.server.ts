import { createServerOnlyFn } from "@tanstack/react-start";
import { parseIcalEvents } from "./ical-events";
import type { CalEvent } from "./google-calendar.server";

export const listIcalEvents = createServerOnlyFn(async (timeMin: string, timeMax: string, timeoutMs = 15000): Promise<CalEvent[]> => {
  const feeds = [
    { url: process.env["ICAL_CENTRAL_URL"], practitioner: undefined },
    { url: process.env["ICAL_PEGGY_URL"], practitioner: "peggy" as const },
    { url: process.env["ICAL_LUCIE_URL"], practitioner: "lucie" as const },
    { url: process.env["ICAL_SOPHIE_URL"], practitioner: "sophie" as const },
  ];
  const results = await Promise.all(feeds.map(async ({ url, practitioner }) => {
    if (!url) throw new Error("Flux iCal non configuré");
    const parsed = new URL(url);
    if (parsed.origin !== "https://calendar.google.com" || !parsed.pathname.startsWith("/calendar/ical/")) throw new Error("Source iCal non autorisée");
    let response: Response;
    try {
      // The Worker runtime rejects Request.cache and redirect: "error"; use "manual" and refuse redirects below.
      response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(timeoutMs), headers: { "Cache-Control": "no-cache", Accept: "text/calendar" } });
    } catch (error) {
      // Never log errors containing private URLs or calendar contents.
      const message = error instanceof Error ? error.message : "";
      // Classify runtime incompatibilities without recording URLs or calendar contents.
      const reason = /redirect/i.test(message) ? "redirect" : /cache/i.test(message) ? "cache-option" : /signal|abort/i.test(message) ? "abort-signal" : /fetch|network/i.test(message) ? "network" : "runtime";
      console.error("iCal read failed", { source: practitioner ?? "central", kind: error instanceof Error ? error.name : "unknown", reason });
      throw new Error("Lecture du flux iCal impossible");
    }
    if (response.status >= 300 && response.status < 400) throw new Error("Redirection du flux iCal refusée");
    if (!response.ok) throw new Error(`Flux iCal indisponible [${response.status}]`);
    const text = await response.text();
    if (text.length > 10000000) throw new Error("Flux iCal trop volumineux");
    try {
      return parseIcalEvents(text, timeMin, timeMax).map((event) => practitioner ? { ...event, practitioner } : event);
    } catch {
      throw new Error("Le flux iCal ne peut pas être interprété de manière fiable");
    }
  }));
  return results.flat();
});