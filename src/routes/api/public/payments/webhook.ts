import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/payments/webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const environment = new URL(request.url).searchParams.get("env");
        if (environment !== "sandbox")
          return new Response("Environnement non autorisé", { status: 400 });
        const { verifyWebhook } = await import("@/lib/stripe.server");
        try {
          await verifyWebhook(request, "sandbox");
        } catch {
          return new Response("Signature invalide", { status: 400 });
        }
        // Test-only payments never create real patient reservations. Paid status is read server-side from Stripe.
        return Response.json({ received: true });
      },
    },
  },
});
