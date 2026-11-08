import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { BOOKING_TZ, formatDateLong, formatTime } from "@/lib/booking-rules";

const localDate = (ms: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: BOOKING_TZ }).format(new Date(ms));

export const Route = createFileRoute("/api/public/jobs/booking-reminders")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
        const now = Date.now();
        const tomorrow = localDate(now + 24 * 3600_000);
        const { data, error } = await supabaseAdmin
          .from("bookings")
          .select("id, first_name, email, practitioner, location, address, starts_at, status")
          .gte("starts_at", new Date(now + 6 * 3600_000).toISOString())
          .lte("starts_at", new Date(now + 48 * 3600_000).toISOString())
          .eq("status", "confirmed");
        if (error) {
          console.error("Reminder query failed", error);
          return new Response("Query failed", { status: 500 });
        }
        const origin = new URL(request.url).origin;
        let sent = 0;
        for (const b of data ?? []) {
          const start = Date.parse(b.starts_at);
          if (localDate(start) !== tomorrow || !b.email) continue;
          try {
            const r = await sendTemplateEmail("booking-reminder", b.email, {
              templateData: {
                firstName: b.first_name,
                summary: `${formatDateLong(start)} à ${formatTime(start)} avec ${b.practitioner}`,
                location:
                  b.location === "cabinet"
                    ? "Cabinet, Eeuwfeestlaan 6, 1860 Meise"
                    : `À domicile, ${b.address}`,
                manageUrl: `${origin}/gerer-rendez-vous`,
              },
              idempotencyKey: `booking-reminder-${b.id}-${b.starts_at}`,
            });
            if (r.sent) sent++;
          } catch (e) {
            console.error("Reminder email failed", b.id, e);
          }
        }
        return Response.json({ success: true, sent });
      },
    },
  },
});
