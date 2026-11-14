import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { requiresMfa, TEAM_IDLE_MS, teamSessionExpired } from '@/lib/team-security';
import { useNavigate } from '@tanstack/react-router';

export function TeamSecurity({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [state, setState] = useState<'loading' | 'denied' | 'mfa' | 'ready'>('loading');
  const [factor, setFactor] = useState('');
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [optional, setOptional] = useState(false);
  async function check() {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) { setState('denied'); return; }
    const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', userData.user.id);
    const mandatory = requiresMfa((roles ?? []).map(r => r.role));
    const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const verified = factors?.totp.find(f => f.status === 'verified');
    setFactor(verified?.id ?? '');
    if (assurance?.currentLevel !== 'aal2' && (mandatory || verified)) { setState('mfa'); return; }
    const { data: allowed } = await supabase.rpc('is_team_member', { _user_id: userData.user.id });
    setOptional(!mandatory && !verified);
    setState(allowed ? 'ready' : 'denied');
  }
  useEffect(() => { void check(); }, []);
  useEffect(() => {
    let started = Date.now();
    let storageKey = '';
    let signingOut = false;
    void supabase.auth.getSession().then(({data}) => {
      if (!data.session) return;
      try {
        const payload = JSON.parse(atob(data.session.access_token.split('.')[1] ?? ''));
        storageKey = `ocdp-team-session-${payload.session_id}`;
        const saved = Number(localStorage.getItem(storageKey));
        started = saved || Number(payload.iat) * 1000 || Date.now();
        localStorage.setItem(storageKey, String(started));
      } catch { started = Date.now(); }
    });
    const expire = async () => {
      if (signingOut) return;
      signingOut = true; setState('denied');
      if (storageKey) localStorage.removeItem(storageKey);
      await queryClient.cancelQueries(); queryClient.clear(); await supabase.auth.signOut();
      await navigate({ to: '/admin', replace: true });
    };
    const activity = () => { if (teamSessionExpired(started, Date.now())) void expire(); };
    const interval = window.setInterval(() => { if (teamSessionExpired(started, Date.now())) void expire(); }, Math.min(TEAM_IDLE_MS, 1000));
    const visibility = () => { if (document.visibilityState === 'visible') activity(); };
    for (const event of ['pointerdown','keydown','touchstart']) window.addEventListener(event, activity, { passive: true });
    document.addEventListener('visibilitychange', visibility);
    return () => { window.clearInterval(interval); for (const event of ['pointerdown','keydown','touchstart']) window.removeEventListener(event, activity); document.removeEventListener('visibilitychange', visibility); };
  }, [queryClient, navigate]);
  if (state === 'loading') return <p>Vérification de votre accès…</p>;
  if (state === 'denied') return <div className="grid gap-4"><p>Ce compte n’a pas accès à cet espace.</p><Button variant="medicalOutline" onClick={() => supabase.auth.signOut()}>Se déconnecter</Button></div>;
  if (state === 'mfa') return <div className="mx-auto grid max-w-sm gap-4"><h2 className="text-xl font-semibold">Double vérification</h2>{!factor ? <Button variant="medical" disabled={busy} onClick={async () => {
    setBusy(true); setMessage('');
    const { data: factors } = await supabase.auth.mfa.listFactors();
    for (const f of factors?.all ?? []) if (f.factor_type === 'totp' && f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Ô Cœur du Pied' });
    if (error) setMessage('La double vérification n’a pas pu être préparée.');
    else { setFactor(data.id); setQr(data.totp.qr_code); }
    setBusy(false);
  }}>Configurer la double vérification</Button> : <>{qr && <><p>Scannez ce code avec votre application de codes de sécurité.</p><img src={qr} alt="Code de configuration de la double vérification" className="mx-auto h-48 w-48" /></>}<form className="grid gap-4" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setMessage('');
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor, code });
    if (error) setMessage('Code incorrect ou expiré.'); else { setQr(''); setCode(''); await check(); }
    setBusy(false);
  }}><Label htmlFor="team-mfa-code">Code de sécurité à 6 chiffres</Label><Input id="team-mfa-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value)} /><Button variant="medical" disabled={busy} type="submit">Vérifier</Button></form></>}{message && <p role="alert">{message}</p>}<Button variant="ghost" onClick={() => supabase.auth.signOut()}>Se déconnecter</Button></div>;
  return <div className="team-private">{optional && <Button variant="medicalOutline" className="mb-6" onClick={() => setState('mfa')}>Activer la double vérification</Button>}{children}</div>;
}