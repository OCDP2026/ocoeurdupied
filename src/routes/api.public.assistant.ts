import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/assistant")({ staticData: { sitemap: false }, server: { handlers: { POST: async ({ request }) => { const { handleChat } = await import("@/lib/chat.server"); return handleChat(request); } } } });
