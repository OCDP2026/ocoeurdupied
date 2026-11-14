CREATE OR REPLACE FUNCTION public.is_team_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT _user_id=auth.uid()
 AND EXISTS(SELECT 1 FROM public.team_members m JOIN auth.users u ON u.id=m.user_id WHERE m.user_id=_user_id AND m.active AND u.email_confirmed_at IS NOT NULL)
 AND EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id::text=auth.jwt()->>'session_id' AND s.user_id=_user_id)
$$;
COMMENT ON FUNCTION public.is_team_member(uuid) IS 'Password-authenticated active team membership and existing session required; no application MFA or absolute session age limit. Clinical permissions and consent remain enforced separately.';
REVOKE ALL ON FUNCTION public.is_team_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated, service_role;