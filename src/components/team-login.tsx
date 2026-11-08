import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TeamLogin({ returnPath = "/admin" }: { returnPath?: string }) {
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
            options: { emailRedirectTo: `${window.location.origin}${returnPath}` },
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

