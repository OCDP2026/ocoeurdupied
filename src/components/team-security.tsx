import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { useNavigate } from '@tanstack/react-router';
import { TeamInitialPassword } from './team-initial-password';

export function TeamSecurity({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [state, setState] = useState<'loading' | 'denied' | 'ready' | 'password'>('loading');
  const [revision,setRevision]=useState(0);
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) { if (active) setState('denied'); return; }
        const { data: allowed, error: accessError } = await supabase.rpc('is_team_member', { _user_id: data.user.id });
        if (!accessError && allowed) { if(active)setState('ready'); return; }
        const {data:required,error:requiredError}=await supabase.rpc('requires_initial_password_change');
        if (active) setState(!requiredError&&required?'password':'denied');
      } catch { if (active) setState('denied'); }
    }
    void check();
    return () => { active = false; };
  }, [revision]);
  if(state==='password')return <TeamInitialPassword onChanged={()=>{setState('loading');setRevision(v=>v+1);}}/>;
  if (state === 'loading') return <p>Vérification de votre accès…</p>;
  if (state === 'denied') return <div className="grid gap-4"><p>Ce compte n’a pas accès à cet espace.</p><Button variant="medicalOutline" onClick={async () => {
    await queryClient.cancelQueries(); queryClient.clear();
    await supabase.auth.signOut(); await navigate({ to: '/admin', replace: true });
  }}>Se déconnecter</Button></div>;
  return <div className="team-private">{children}</div>;
}