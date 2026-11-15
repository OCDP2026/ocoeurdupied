import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
export const activatePractitioner = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(d=>z.object({name:z.enum(['Peggy','Lucie']),password:z.string().min(8).max(128)}).parse(d))
 .handler(async({data,context})=>{
  const {data:allowed}=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
  const {data:admin}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(!allowed||!admin)throw new Error('Accès administratrice requis.');
  const {data:member,error}=await context.supabase.from('team_members').select('id,email,user_id').eq('display_name',data.name).eq('active',true).single();
  if(error||!member)throw new Error('Compte praticienne introuvable.');
  if(member.user_id)throw new Error('Ce compte est déjà activé ; son mot de passe ne sera pas remplacé.');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:created,error:createError}=await supabaseAdmin.auth.admin.createUser({email:member.email,password:data.password,email_confirm:true});
  if(createError||!created.user)throw new Error('Activation impossible ; vérifiez si cette adresse possède déjà un compte.');
  const {error:roleError}=await supabaseAdmin.from('user_roles').upsert({user_id:created.user.id,role:'praticienne'},{onConflict:'user_id,role'});
  if(roleError)throw new Error('Rôle non attribué ; accès bloqué.');
  const {error:linkError}=await supabaseAdmin.from('team_members').update({user_id:created.user.id,password_change_required:true}).eq('id',member.id).is('user_id',null);
  if(linkError)throw new Error('Compte créé, liaison à vérifier.');
  return {ok:true};
 });
export const requirePractitionerPasswordChange = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(d=>z.object({name:z.enum(['Peggy','Lucie'])}).parse(d))
 .handler(async({data,context})=>{
  const {data:allowed}=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
  const {data:admin}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(!allowed||!admin)throw new Error('Accès administratrice requis.');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:members,error}=await supabaseAdmin.from('team_members').update({password_change_required:true}).eq('display_name',data.name).eq('active',true).select('password_change_required');
  if(error||members?.length!==1||!members[0]?.password_change_required)throw new Error('Changement obligatoire non enregistré.');
  return {ok:true};
 });
export const completeInitialPasswordChange = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(d=>z.object({currentPassword:z.string().min(1).max(128),password:z.string().min(10).max(128)}).refine(d=>d.password!==d.currentPassword,'Choisissez un nouveau mot de passe.').parse(d))
 .handler(async({data,context})=>{
  const {data:required}=await context.supabase.rpc('requires_initial_password_change');
  if(!required)throw new Error('Changement initial non disponible.');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:member,error}=await supabaseAdmin.from('team_members').select('id,email,password_change_required').eq('user_id',context.userId).eq('active',true).single();
  if(error||!member?.password_change_required)throw new Error('Changement initial non disponible.');
  const {error:passwordError}=await context.supabase.auth.updateUser({password:data.password,current_password:data.currentPassword});
  if(passwordError)throw new Error('Le mot de passe n’a pas pu être changé. Vérifiez le mot de passe actuel.');
  const {error:clearError}=await supabaseAdmin.from('team_members').update({password_change_required:false}).eq('id',member.id).eq('user_id',context.userId);
  if(clearError)throw new Error('Mot de passe changé ; ouverture de l’accès à vérifier.');
  return {ok:true};
 });
export const inviteTeamMember = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ email: z.string().email().max(255), name: z.string().trim().min(1).max(80), role: z.enum(['praticienne','renfort','responsable','admin']), isPublic: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc('is_team_member', { _user_id: context.userId });
    const { data: admin } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!allowed || !admin) throw new Error('Seule une administratrice active peut créer un compte.');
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