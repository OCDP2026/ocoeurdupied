import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
export const inviteTeamMember = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ email: z.string().email().max(255), name: z.string().trim().min(1).max(80), role: z.enum(['praticienne','renfort','responsable','admin']), isPublic: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc('is_team_member', { _user_id: context.userId });
    const { data: admin } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!allowed || !admin) throw new Error('Seule l’administratrice avec double vérification peut créer un compte.');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const email = data.email.trim().toLowerCase();
    const { data: existing, error: checkError } = await context.supabase.from('team_members').select('user_id').eq('email', email).maybeSingle();
    if (checkError) throw new Error('Vérification du compte impossible.');
    if (existing?.user_id) throw new Error('Ce compte existe déjà.');
    const { data: invitation, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, { redirectTo: 'https://ocoeurdupied.be/reset-password' });
    if (error || !invitation.user) throw new Error('L’invitation n’a pas pu être envoyée. Vérifiez si le compte existe déjà.');
    const { error: memberError } = await supabaseAdmin.from('team_members').upsert({ email, display_name: data.name, user_id: invitation.user.id, active: true, is_public: data.role === 'renfort' ? false : data.isPublic }, { onConflict: 'email' });
    if (memberError) throw new Error('Compte invité, mais accès non attribué. Réessayez depuis la gestion des accès.');
    const { error: roleError } = await supabaseAdmin.from('user_roles').insert({ user_id: invitation.user.id, role: data.role });
    if (roleError) throw new Error('Le rôle n’a pas pu être attribué. L’accès reste bloqué.');
    return { ok: true };
  });