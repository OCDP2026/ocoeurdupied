// Journal of calendar sources that could not be read. Source name and reason only: never patient data, URLs or event contents.
const LOG_THROTTLE_MS = 10 * 60_000;
const lastLogged = new Map<string, number>();

/** Short, privacy-safe reason for a failed Google Agenda read. */
export function googleFailureReason(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const status = /\[(\d{3})\]/.exec(message)?.[1];
  if (status) return `HTTP ${status}`;
  if (/non connecté/i.test(message)) return "agenda non connecté";
  if (/timed? ?out|abort/i.test(message) || (error instanceof Error && /timeout|abort/i.test(error.name))) return "timeout";
  if (/fetch|network/i.test(message)) return "réseau";
  return "lecture impossible";
}

export async function recordSourceFailures(failures: readonly { source: string; reason: string }[]) {
  if (!failures.length) return;
  const now = Date.now();
  const rows = failures
    .map((f) => ({ source: f.source.slice(0, 80), motif: f.reason.slice(0, 120) }))
    .filter((row) => {
      console.error("Availability source failed", row);
      // One row per source and reason every ten minutes: a long outage must not flood the journal.
      const key = `${row.source}|${row.motif}`;
      if ((lastLogged.get(key) ?? 0) > now - LOG_THROTTLE_MS) return false;
      lastLogged.set(key, now);
      return true;
    });
  if (!rows.length) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("availability_source_errors").insert(rows);
    if (error) console.error("Availability journal write failed", { code: error.code });
  } catch {
    // The journal must never break a slot search or a booking.
    console.error("Availability journal unavailable");
  }
}
