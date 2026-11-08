import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getTeamData } from "@/lib/booking.functions";
import { adminCategories, postalCodeOf, type AdminFilter } from "@/lib/admin-bookings";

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
  }),
  component: AdminPage,
});

type Booking = Awaited<ReturnType<typeof getTeamData>>["bookings"][number];

const filters: { id: AdminFilter; label: string }[] = [
  { id: "all", label: "Tous" },
  { id: "paid", label: "Encaissés" },
  { id: "cancelled", label: "Annulés" },
  { id: "modified", label: "Modifiés" },
];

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
    <main>
      <section className="page-intro">
        <div className="site-width">
          <p className="eyebrow">Espace réservé à l’équipe</p>
          <h1>Suivi des rendez-vous</h1>
        </div>
      </section>
      <section className="site-width section-space">
        {!ready ? null : session ? <Dashboard /> : <Login />}
      </section>
    </main>
  );
}

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState("");
  return (
    <form
      className="mx-auto grid max-w-sm gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setError("E-mail ou mot de passe incorrect.");
        setBusy(false);
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="admin-email">Adresse e-mail</Label>
        <Input id="admin-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="admin-password">Mot de passe</Label>
        <Input id="admin-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {info && <p className="text-sm">{info}</p>}
      <Button variant="medical" type="submit" disabled={busy}>
        Se connecter
      </Button>
      <Button
        type="button"
        variant="medicalOutline"
        disabled={busy || !email || password.length < 8}
        onClick={async () => {
          setError("");
          const { error } = await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/admin` },
          });
          if (error) setError("La création de l’accès a échoué (mot de passe de 8 caractères minimum).");
          else setInfo("Un e-mail de confirmation vous a été envoyé. Cliquez sur le lien puis revenez ici.");
        }}
      >
        Créer mon accès (première fois)
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={busy || !email}
        onClick={async () => {
          await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/reset-password`,
          });
          setInfo("Si ce compte existe, un e-mail pour choisir un nouveau mot de passe a été envoyé.");
        }}
      >
        Mot de passe oublié
      </Button>
    </form>
  );
}

const dateFmt = new Intl.DateTimeFormat("fr-BE", { dateStyle: "full", timeZone: "Europe/Brussels" });
const timeFmt = new Intl.DateTimeFormat("fr-BE", { timeStyle: "short", timeZone: "Europe/Brussels" });

function Dashboard() {
  const load = useServerFn(getTeamData);
  const [data, setData] = useState<{ isAdmin: boolean; bookings: Booking[] } | null>(null);
  const [filter, setFilter] = useState<AdminFilter>("all");
  useEffect(() => {
    load().then(setData).catch(() => setData({ isAdmin: false, bookings: [] }));
  }, [load]);
  const rows = useMemo(
    () => (data?.bookings ?? []).filter((b) => filter === "all" || adminCategories(b).includes(filter)),
    [data, filter],
  );

  if (!data) return <p>Chargement…</p>;
  if (!data.isAdmin)
    return (
      <div className="grid gap-4">
        <p>Ce compte n’a pas accès à l’espace administration.</p>
        <Button variant="medicalOutline" onClick={() => supabase.auth.signOut()}>Se déconnecter</Button>
      </div>
    );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <Button key={f.id} variant={filter === f.id ? "medical" : "medicalOutline"} onClick={() => setFilter(f.id)}>
            {f.label}
          </Button>
        ))}
        <Button variant="ghost" className="ml-auto" onClick={() => supabase.auth.signOut()}>
          Se déconnecter
        </Button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Heure</th>
              <th className="p-3">Code postal</th>
              <th className="p-3">Patient</th>
              <th className="p-3">Praticienne</th>
              <th className="p-3">Lieu</th>
              <th className="p-3">Situation</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td className="p-3" colSpan={7}>Aucun rendez-vous dans cette catégorie.</td></tr>
            )}
            {rows.map((b) => {
              const cats = adminCategories(b);
              return (
                <tr key={b.id} className="border-t border-border">
                  <td className="p-3 capitalize">{dateFmt.format(new Date(b.starts_at))}</td>
                  <td className="p-3">{timeFmt.format(new Date(b.starts_at))}</td>
                  <td className="p-3">{postalCodeOf(b.address) ?? "—"}</td>
                  <td className="p-3">{b.first_name} {b.last_name}</td>
                  <td className="p-3 capitalize">{b.practitioner}</td>
                  <td className="p-3 capitalize">{b.location}</td>
                  <td className="p-3">
                    {cats.includes("paid") && <span className="block">Encaissé {((b.deposit_paid_cents ?? 0) / 100).toFixed(2)} €</span>}
                    {cats.includes("cancelled") && (
                      <span className="block">Annulé{b.cancellation_fee_cents ? ` (frais ${(b.cancellation_fee_cents / 100).toFixed(2)} €)` : " (sans frais)"}</span>
                    )}
                    {cats.includes("modified") && <span className="block">Modifié ({b.reschedule_count}×)</span>}
                    {cats.length === 0 && <span>Confirmé</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
