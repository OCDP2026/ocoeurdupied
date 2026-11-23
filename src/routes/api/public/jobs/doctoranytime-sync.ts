import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/doctoranytime-sync")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { syncDoctoranytimeEmails } = await import("@/lib/doctoranytime-sync.server");
        try { return Response.json(await syncDoctoranytimeEmails()); }
        catch (e) { console.error(e); return new Response(String(e), { status: 500 }); }
      },
    },
  },
});
