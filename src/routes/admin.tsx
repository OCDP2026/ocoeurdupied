import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { TeamSecurity } from "@/components/team-security";
import { TeamLogin } from "@/components/team-login";
import { TeamWorkspace } from "@/components/team-workspace";

export const Route = createFileRoute("/admin")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Espace administration — Ô Cœur du Pied" },
      { name: "description", content: "Suivi interne des rendez-vous du cabinet." },
      { property: "og:title", content: "Espace administration — Ô Cœur du Pied" },
      { property: "og:description", content: "Suivi interne des rendez-vous du cabinet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://ocoeurdupied.be/admin" }],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <main className="team-private">
      <section className="page-intro">
        <div className="site-width">
          <p className="eyebrow">Espace réservé à l’équipe</p>
          <h1>Espace équipe</h1>
        </div>
      </section>
      <section className="site-width section-space">
        {!ready ? null : session ? <TeamSecurity><TeamWorkspace userId={session.user.id} /></TeamSecurity> : <TeamLogin />}
      </section>
    </main>
  );
}

