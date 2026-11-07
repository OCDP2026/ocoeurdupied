import { describe, expect, it } from "vitest";
import { parseIcalEvents } from "@/lib/ical-events";
import { calendarEventBlocks, practitioners } from "@/lib/booking-rules";

const calendar = (...events: string[]) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${events.join("\r\n")}\r\nEND:VCALENDAR`;
const event = (lines: string) => `BEGIN:VEVENT\r\n${lines.replaceAll("\n", "\r\n")}\r\nEND:VEVENT`;
const range = ["2026-11-09T00:00:00Z", "2026-11-13T00:00:00Z"] as const;

describe("Read-only iCal availability", () => {
  it("preserves exclusive all-day ends", () => {
    const parsed = parseIcalEvents(calendar(event("UID:holiday\nDTSTART;VALUE=DATE:20261109\nDTEND;VALUE=DATE:20261112")), ...range);
    expect(parsed[0]?.start).toEqual({ date: "2026-11-09" });
    expect(parsed[0]?.end).toEqual({ date: "2026-11-12" });
  });
  it("expands recurring bookings with excluded and moved occurrences", () => {
    const parsed = parseIcalEvents(calendar(
      event("UID:weekly\nDTSTART:20261109T090000Z\nDTEND:20261109T094500Z\nRRULE:FREQ=DAILY;COUNT=3\nEXDATE:20261110T090000Z"),
      event("UID:weekly\nRECURRENCE-ID:20261111T090000Z\nDTSTART:20261111T100000Z\nDTEND:20261111T104500Z"),
    ), ...range);
    expect(parsed.map((e) => e.start.dateTime)).toEqual(["2026-11-09T09:00:00.000Z", "2026-11-11T10:00:00.000Z"]);
  });
  it("ignores cancelled and transparent events", () => {
    const parsed = parseIcalEvents(calendar(...["STATUS:CANCELLED", "TRANSP:TRANSPARENT"].map((status) => event(`UID:${status}\nDTSTART:20261109T090000Z\nDTEND:20261109T094500Z\n${status}`))), ...range);
    expect(parsed).toEqual([]);
  });
  it("interprets floating appointment times in Brussels", () => {
    const parsed = parseIcalEvents(calendar(event("UID:local\nDTSTART:20261109T090000\nDTEND:20261109T094500")), ...range);
    expect(parsed[0]?.start.dateTime).toBe("2026-11-09T08:00:00.000Z");
    expect(parsed[0]?.end.dateTime).toBe("2026-11-09T08:45:00.000Z");
  });
  it("blocks global off/team events from Sophie without blocking unrelated appointments", () => {
    expect(calendarEventBlocks({ practitioner: "sophie", colorId: "11" }, "lucie")).toBe(true);
    expect(calendarEventBlocks({ practitioner: "sophie", colorId: "10" }, "peggy")).toBe(true);
    expect(calendarEventBlocks({ practitioner: "sophie", colorId: "7" }, "lucie")).toBe(false);
    expect(calendarEventBlocks({}, "peggy")).toBe(true);
    expect(calendarEventBlocks({ practitioner: "sophie", colorId: "8" }, "lucie")).toBe(false);
  });
  it("keeps the requested practitioner colors", () => {
    expect(practitioners.map(({ id, bookingColorId }) => [id, bookingColorId])).toEqual([["lucie", "3"], ["peggy", "5"], ["sophie", "7"]]);
  });
});