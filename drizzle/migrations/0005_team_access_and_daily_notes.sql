CREATE TABLE public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION public.normalize_team_email() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.email := lower(trim(NEW.email)); NEW.updated_at := now(); RETURN NEW; END $$;
CREATE TRIGGER team_members_normalize BEFORE INSERT OR UPDATE ON public.team_members FOR EACH ROW EXECUTE FUNCTION public.normalize_team_email();

CREATE OR REPLACE FUNCTION public.is_team_member(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin') OR EXISTS (
    SELECT 1 FROM public.team_members m JOIN auth.users u ON lower(u.email) = m.email
    WHERE u.id = _user_id AND m.active AND u.email_confirmed_at IS NOT NULL)
$$;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_members TO authenticated;
GRANT ALL ON public.team_members TO service_role;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "team reads members" ON public.team_members FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()));
CREATE POLICY "admins add members" ON public.team_members FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins edit members" ON public.team_members FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins remove members" ON public.team_members FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.team_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL DEFAULT auth.uid(),
  author_name text NOT NULL,
  note_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Brussels')::date,
  booking_id uuid,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX team_notes_date_idx ON public.team_notes(note_date, created_at);
GRANT SELECT, INSERT, DELETE ON public.team_notes TO authenticated;
GRANT ALL ON public.team_notes TO service_role;
ALTER TABLE public.team_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "team reads notes" ON public.team_notes FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()));
CREATE POLICY "team writes own notes" ON public.team_notes FOR INSERT TO authenticated WITH CHECK (public.is_team_member(auth.uid()) AND author_id = auth.uid());
CREATE POLICY "authors delete own notes" ON public.team_notes FOR DELETE TO authenticated USING (author_id = auth.uid() AND public.is_team_member(auth.uid()));