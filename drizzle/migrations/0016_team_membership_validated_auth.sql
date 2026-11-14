CREATE OR REPLACE FUNCTION public.is_team_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT _user_id=auth.uid()
 AND EXISTS(SELECT 1 FROM public.team_members m JOIN auth.users u ON u.id=m.user_id WHERE m.user_id=_user_id AND m.active AND u.email_confirmed_at IS NOT NULL)
$$;
COMMENT ON FUNCTION public.is_team_member(uuid) IS 'Validated authenticated identity and confirmed active team membership; no MFA or application session age limit. Clinical access and consent enforced separately.';
REVOKE ALL ON FUNCTION public.is_team_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated, service_role;