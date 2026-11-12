import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — Ô Cœur du Pied" },
      { name: "description", content: "Choisir un nouveau mot de passe pour l’espace équipe." },
      { property: "og:title", content: "Nouveau mot de passe — Ô Cœur du Pied" },
      { property: "og:description", content: "Choisir un nouveau mot de passe pour l’espace équipe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://ocoeurdupied.be/reset-password" }],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <main>
      <section className="page-intro">
        <div className="site-width">
          <h1>Nouveau mot de passe</h1>
        </div>
      </section>
      <section className="site-width section-space">
        <form
          className="mx-auto grid max-w-sm gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const { error } = await supabase.auth.updateUser({ password });
            if (error) setMsg("Le lien a expiré ou le mot de passe est trop court (8 caractères minimum).");
            else navigate({ to: "/admin" });
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="new-password">Nouveau mot de passe</Label>
            <Input id="new-password" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {msg && <p className="text-sm text-destructive">{msg}</p>}
          <Button variant="medical" type="submit">Enregistrer</Button>
        </form>
      </section>
    </main>
  );
}
