import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TeamLogin } from "@/components/team-login";
import { TeamSecurity } from "@/components/team-security";
import { TeamAvailability } from "@/components/team-availability";
import { inviteTeamMember } from "@/lib/team-management.functions";
import { useServerFn } from "@tanstack/react-start";
import { TeamBookings } from "@/components/team-bookings";

export const Route = createFileRoute("/outils")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Outils de l’équipe — Ô Cœur du Pied" },
      { name: "description", content: "Espace privé de l’équipe : tchat du jour et gestion des accès." },
      { property: "og:title", content: "Outils de l’équipe — Ô Cœur du Pied" },
      { property: "og:description", content: "Espace privé de l’équipe du cabinet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://ocoeurdupied.be/outils" }],
  }),
  component: OutilsPage,
});

type Member = { id: string; email: string; display_name: string; active: boolean };
type Note = { id: string; author_id: string; author_name: string; note_date: string; body: string; created_at: string };

const todayBrussels = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date());
const timeFmt = new Intl.DateTimeFormat("fr-BE", { timeStyle: "short", timeZone: "Europe/Brussels" });

function OutilsPage() {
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
          <h1>Outils</h1>
        </div>
      </section>
      <section className="site-width section-space">
        {!ready ? null : session ? <TeamSecurity><Tools session={session} /></TeamSecurity> : <TeamLogin returnPath="/outils" />}
      </section>
    </main>
  );
}

function Tools({ session }: { session: Session }) {
  const [state, setState] = useState<{ allowed: boolean; admin: boolean; name: string } | null>(null);
  useEffect(() => {
    (async () => {
      const uid = session.user.id;
      const [{ data: allowed }, { data: admin }, { data: me }] = await Promise.all([
        supabase.rpc("is_team_member", { _user_id: uid }),
        supabase.rpc("has_role", { _user_id: uid, _role: "admin" }),
        supabase.from("team_members").select("display_name").eq("email", (session.user.email ?? "").toLowerCase()).maybeSingle(),
      ]);
      setState({ allowed: !!allowed, admin: !!admin, name: me?.display_name ?? (admin ? "Sophie" : session.user.email ?? "") });
    })();
  }, [session]);

  if (!state) return <p>Chargement…</p>;
  if (!state.allowed)
    return (
      <div className="grid gap-4">
        <p>Ce compte n’a pas (ou plus) accès aux outils de l’équipe. Demandez à Sophie de vous ajouter.</p>
        <Button variant="medicalOutline" onClick={() => supabase.auth.signOut()}>Se déconnecter</Button>
      </div>
    );
  return (
    <div className="grid gap-10">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto">Bonjour {state.name}</p>
        <Button variant="medical" asChild>
          <a href="https://drive.google.com/drive/folders/1WLXG33LHaY0XZSVj1MgPctD1il-ERsHZ" target="_blank" rel="noreferrer">
            Dossiers patients
          </a>
        </Button>
        {state.admin && (
          <Button variant="medicalOutline" asChild><Link to="/admin">Suivi des rendez-vous</Link></Button>
        )}
        <Button variant="ghost" onClick={() => supabase.auth.signOut()}>Se déconnecter</Button>
      </div>
      <TeamAvailability admin={state.admin} userId={session.user.id} />
      <TeamBookings />
      <DailyChat userId={session.user.id} name={state.name} />
      {state.admin && <AccessManager />}
    </div>
  );
}

function DailyChat({ userId, name }: { userId: string; name: string }) {
  const [day, setDay] = useState(todayBrussels());
  const [who, setWho] = useState("all");
  const [notes, setNotes] = useState<Note[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data } = await supabase.from("team_notes").select("*").eq("note_date", day).order("created_at");
    setNotes(data ?? []);
  }, [day]);
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);
  const authors = useMemo(() => Array.from(new Set(notes.map((n) => n.author_name))), [notes]);
  const shown = notes.filter((n) => who === "all" || n.author_name === who);

  return (
    <div className="grid gap-4">
      <h2>Tchat du jour</h2>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1">
          <Label htmlFor="chat-day">Jour</Label>
          <Input id="chat-day" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {["all", ...authors].map((a) => (
            <Button key={a} size="sm" variant={who === a ? "medical" : "medicalOutline"} onClick={() => setWho(a)}>
              {a === "all" ? "Toutes" : a}
            </Button>
          ))}
        </div>
      </div>
      <ul className="grid gap-2">
        {shown.length === 0 && <li className="text-muted-foreground">Aucun message ce jour-là.</li>}
        {shown.map((n) => (
          <li key={n.id} className="rounded-lg border border-border p-3">
            <p className="text-sm text-muted-foreground">
              {timeFmt.format(new Date(n.created_at))} · {n.author_name}
            </p>
            <p className="whitespace-pre-wrap">{n.body}</p>
            {n.author_id === userId && (
              <button
                className="text-sm text-muted-foreground underline"
                onClick={async () => {
                  await supabase.from("team_notes").delete().eq("id", n.id);
                  load();
                }}
              >
                Supprimer
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="grid gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const body = text.trim();
          if (!body) return;
          setError("");
          const { error } = await supabase.from("team_notes").insert({ body, author_name: name, note_date: day });
          if (error) setError("Le message n’a pas pu être envoyé.");
          else {
            setText("");
            load();
          }
        }}
      >
        <Label htmlFor="chat-text">Nouveau message</Label>
        <Textarea
          id="chat-text"
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ex. : pas de réponse, ai appelé plusieurs fois · prochain rdv le … · demande une facture"
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button variant="medical" type="submit" className="justify-self-start">Envoyer</Button>
      </form>
    </div>
  );
}

function AccessManager() {
  const invite = useServerFn(inviteTeamMember);
  const [role, setRole] = useState<"praticienne" | "renfort" | "responsable" | "admin">("praticienne");
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [nameField, setNameField] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data } = await supabase.from("team_members").select("*").order("display_name");
    setMembers(data ?? []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="grid gap-4">
      <h2>Accès de l’équipe</h2>

      <ul className="grid gap-2">
        {members.length === 0 && <li className="text-muted-foreground">Aucune collègue ajoutée.</li>}
        {members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
            <span className="font-semibold">{m.display_name}</span>
            <span className="text-sm text-muted-foreground">{m.email}</span>
            <span className="text-sm">{m.active ? "Accès actif" : "Accès coupé"}</span>
            <Button
              size="sm"
              className="ml-auto"
              variant={m.active ? "medicalOutline" : "medical"}
              onClick={async () => {
                await supabase.from("team_members").update({ active: !m.active }).eq("id", m.id);
                load();
              }}
            >
              {m.active ? "Couper l’accès" : "Rétablir l’accès"}
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg("");
          try {
            await invite({ data: { email: email.trim(), name: nameField.trim(), role, isPublic: false } });
            setEmail(""); setNameField(""); setMsg("Invitation envoyée. La collègue choisit son mot de passe par e-mail."); await load();
          } catch (e) { setMsg(e instanceof Error ? e.message : "Invitation impossible."); }
        }}
      >
        <div className="grid gap-1">
          <Label htmlFor="m-name">Prénom</Label>
          <Input id="m-name" required value={nameField} onChange={(e) => setNameField(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="m-email">Adresse e-mail</Label>
          <Input id="m-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="grid gap-1"><Label htmlFor="m-role">Rôle</Label><select id="m-role" className="rounded-md border border-input bg-background p-3" value={role} onChange={e => { const v = e.target.value; if (v === "praticienne" || v === "renfort" || v === "responsable" || v === "admin") setRole(v); }}><option value="praticienne">Praticienne</option><option value="renfort">Renfort (non public)</option><option value="responsable">Responsable</option><option value="admin">Administration (sans accès clinique)</option></select></div><Button variant="medical" type="submit">Inviter</Button>
        {msg && <p className="w-full text-sm">{msg}</p>}
      </form>
    </div>
  );
}
