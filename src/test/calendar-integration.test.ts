import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({ createServerOnlyFn: (fn: unknown) => fn }));
import { listIcalEvents } from "@/lib/ical-calendar.server";
import { insertEvent } from "@/lib/google-calendar.server";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const feeds = ["CENTRAL", "PEGGY", "LUCIE", "SOPHIE"];
const source = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:test\r\nDTSTART:20261109T090000Z\r\nDTEND:20261109T094500Z\r\nEND:VEVENT\r\nEND:VCALENDAR";
const setup = () => feeds.forEach((name) => vi.stubEnv(`ICAL_${name}_URL`, `https://calendar.google.com/calendar/ical/test-${name}/basic.ics`));

describe("Secure calendar integration", () => {
  it("reads all four feeds including Sophie with no writes", async () => {
    setup();
    const fetcher = vi.fn().mockImplementation(() => Promise.resolve(new Response(source)));
    vi.stubGlobal("fetch", fetcher);
    const events = await listIcalEvents("2026-11-09T00:00:00Z", "2026-11-10T00:00:00Z");
    expect(events.map((e) => e.practitioner)).toEqual([undefined, "peggy", "lucie", "sophie"]);
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(fetcher.mock.calls.every((call) => call[1].headers["Cache-Control"] === "no-cache" && call[1].method === undefined)).toBe(true);
  });
  it("reads fresh feeds without the cache option rejected by deployed runtimes", async () => {
    setup();
    const fetcher = vi.fn().mockImplementation((_url, options) => {
      if ("cache" in options) throw new TypeError("Unsupported cache mode");
      return Promise.resolve(new Response(source));
    });
    vi.stubGlobal("fetch", fetcher);
    const events = await listIcalEvents("2026-11-09T00:00:00Z", "2026-11-10T00:00:00Z");
    expect(events).toHaveLength(4);
    expect(fetcher.mock.calls.every((call) => call[1].redirect === "manual")).toBe(true);
  });
  it("refuses redirected feeds instead of following them", async () => {
    setup();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { Location: "https://example.com" } })));
    await expect(listIcalEvents("2026-11-09T00:00:00Z", "2026-11-10T00:00:00Z")).rejects.toThrow();
  });
  it("fails closed if any calendar cannot be read", async () => {
    setup();
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(new Response(source, { status: url.includes("SOPHIE") ? 403 : 200 }))));
    await expect(listIcalEvents("2026-11-09T00:00:00Z", "2026-11-10T00:00:00Z")).rejects.toThrow("[403]");
  });
  it.each([
    ["lucie", "754f35a647c7e721fa31ea48d915636b0902217dd2b28727ab010ab5fdae152f", "3"],
    ["peggy", "e0fb21e5619fbb2ffbaeb17707be29e77d21dde48ef925620c75eed3c6da72eb", "5"],
  ])("creates %s bookings only in her dedicated Google subcalendar", async (practitioner, id, colorId) => {
    vi.stubEnv("LOVABLE_API_KEY", "test-only"); vi.stubEnv("GOOGLE_CALENDAR_API_KEY", "test-only");
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "new-booking" })));
    vi.stubGlobal("fetch", fetcher);
    const body = { summary: `${practitioner} — Patient (Cabinet)`, colorId, description: "Patient details" };
    await expect(insertEvent(practitioner, body)).resolves.toEqual({ id: "new-booking" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe(`https://connector-gateway.lovable.dev/google_calendar/calendar/v3/calendars/${id}%40group.calendar.google.com/events`);
    expect(fetcher.mock.calls[0]?.[1].method).toBe("POST");
    expect(JSON.parse(fetcher.mock.calls[0]?.[1].body)).toEqual(body);
  });
});