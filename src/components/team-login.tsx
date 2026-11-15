import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff } from 'lucide-react';

export function TeamLogin(_props: { returnPath?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
        <div className="relative"><Input id="admin-password" className="pr-12" autoComplete="current-password" type={showPassword?'text':'password'} required value={password} onChange={(e) => setPassword(e.target.value)} /><Button type="button" size="icon" variant="ghost" className="absolute right-0 top-0" aria-label={showPassword?'Masquer le mot de passe':'Afficher le mot de passe'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff/>:<Eye/>}</Button></div>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {info && <p className="text-sm">{info}</p>}
      <Button variant="medical" type="submit" disabled={busy}>
        Se connecter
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

