import ICAL from "ical.js";
import { brusselsToUtc } from "./booking-rules";
import type { CalEvent } from "./google-calendar.server";

/** Read-only projection. Never serialize this projection back into source calendars. */
export function parseIcalEvents(text: string, timeMin: string, timeMax: string): CalEvent[] {
  const calendar = new ICAL.Component(ICAL.parse(text));
  if (calendar.name !== "vcalendar") throw new Error("Flux iCal invalide");
  // ICAL resolves embedded VTIMEZONE definitions through the parent calendar.
  const lower = Date.parse(timeMin), upper = Date.parse(timeMax);
  const result: CalEvent[] = [];
  const toMs = (time: ICAL.Time) => {
    if (time.isDate || time.zone.tzid === "floating") {
      return brusselsToUtc(time.toString().slice(0, 10), time.isDate ? 0 : time.hour * 60 + time.minute) + (time.isDate ? 0 : time.second * 1000);
    }
    return time.toJSDate().getTime();
  };
  for (const component of calendar.getAllSubcomponents("vevent")) {
    const event = new ICAL.Event(component);
    if (event.isRecurrenceException()) continue;
    const append = (source: ICAL.Event, start: ICAL.Time, end: ICAL.Time) => {
      if (source.component.getFirstPropertyValue("status") === "CANCELLED" || source.component.getFirstPropertyValue("transp") === "TRANSPARENT") return;
      const startMs = toMs(start), endMs = toMs(end);
      // Historical malformed entries outside the requested period cannot affect this period.
      if (Number.isFinite(startMs) && (startMs >= upper || (Number.isFinite(endMs) && endMs <= lower))) return;
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) throw new Error("Dates iCal invalides");
      // Zero-length markers (TimeTree holiday labels such as "NOËL" at 01:00–01:00) occupy no time: ignore them instead of rejecting the whole feed.
      if (endMs <= startMs) return;
      if (startMs >= upper || endMs <= lower) return;
      result.push({
        id: `${event.uid}/${start.toString()}`, iCalUID: event.uid,
        start: start.isDate ? { date: start.toString() } : { dateTime: new Date(startMs).toISOString() },
        end: end.isDate ? { date: end.toString() } : { dateTime: new Date(endMs).toISOString() },
        description: source.description,
        summary: source.summary,
        location: source.location,
      });
    };
    if (!event.isRecurring()) { append(event, event.startDate, event.endDate); continue; }
    const iterator = event.iterator();
    let exhausted = false;
    // Bound CPU work; an unsupported/huge feed must not silently expose free slots.
    for (let count = 0; count < 100000; count++) {
      const occurrence = iterator.next();
      if (!occurrence || toMs(occurrence) >= upper) { exhausted = true; break; }
      const details = event.getOccurrenceDetails(occurrence);
      append(details.item, details.startDate, details.endDate);
    }
    if (!exhausted) throw new Error("Flux iCal trop complexe");
    // Include moved exceptions whose original occurrence was outside the requested range.
    for (const exception of Object.values(event.exceptions)) append(exception, exception.startDate, exception.endDate);
  }
  return result.filter((event, index) => result.findIndex((other) => other.id === event.id) === index);
}