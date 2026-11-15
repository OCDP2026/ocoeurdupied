import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { TeamSecurity } from './team-security';

const auth = vi.hoisted(() => ({
  getUser: vi.fn(), signOut: vi.fn(), rpc: vi.fn(), mfa: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getUser: auth.getUser, signOut: auth.signOut, mfa: { getAuthenticatorAssuranceLevel: auth.mfa } }, rpc: auth.rpc,
} }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ cancelQueries: vi.fn(), clear: vi.fn() }) }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });

it('autorise un membre confirmé sans demander de seconde authentification', async () => {
  auth.getUser.mockResolvedValue({ data: { user: { id: 'sophie' } }, error: null });
  auth.rpc.mockResolvedValue({ data: true, error: null });
  render(<TeamSecurity><div>Contenu privé</div></TeamSecurity>);
  await screen.findByText('Contenu privé');
  expect(auth.rpc).toHaveBeenCalledWith('is_team_member', { _user_id: 'sophie' });
  expect(auth.mfa).not.toHaveBeenCalled();
});

it('ne déconnecte pas après deux heures ou après un jour', async () => {
  vi.useFakeTimers();
  auth.getUser.mockResolvedValue({ data: { user: { id: 'sophie' } }, error: null });
  auth.rpc.mockResolvedValue({ data: true, error: null });
  render(<TeamSecurity><div>Contenu privé</div></TeamSecurity>);
  await act(async () => { await Promise.resolve(); });
  await act(async () => { vi.advanceTimersByTime(2 * 60 * 60 * 1000); });
  expect(auth.signOut).not.toHaveBeenCalled();
  await act(async () => { vi.advanceTimersByTime(24 * 60 * 60 * 1000); });
  expect(auth.signOut).not.toHaveBeenCalled();
  expect(screen.getByText('Contenu privé')).toBeInTheDocument();
});

it('refuse le contenu privé quand le membre est révoqué', async () => {
  auth.getUser.mockResolvedValue({ data: { user: { id: 'revoked' } }, error: null });
  auth.rpc.mockResolvedValue({ data: false, error: null });
  render(<TeamSecurity><div>Contenu privé</div></TeamSecurity>);
  await screen.findByText('Ce compte n’a pas accès à cet espace.');
  expect(screen.queryByText('Contenu privé')).toBeNull();
});
it('bloque les dossiers tant que le mot de passe initial doit être changé',async()=>{
 auth.getUser.mockResolvedValue({data:{user:{id:'peggy'}},error:null});
 auth.rpc.mockImplementation((name:string)=>Promise.resolve({data:name==='requires_initial_password_change',error:null}));
 render(<TeamSecurity><div>Contenu privé</div></TeamSecurity>);
 await screen.findByText('Choisir votre mot de passe personnel');
 expect(screen.queryByText('Contenu privé')).toBeNull();
});