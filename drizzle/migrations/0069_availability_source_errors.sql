CREATE TABLE public.availability_source_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL CHECK (char_length(source) <= 80),
  motif text NOT NULL CHECK (char_length(motif) <= 120)
);
COMMENT ON TABLE public.availability_source_errors IS 'Journal des agendas illisibles lors du calcul des disponibilités : nom de la source et motif uniquement, jamais de données patient.';
CREATE INDEX availability_source_errors_created_at_idx ON public.availability_source_errors (created_at DESC);
GRANT SELECT ON public.availability_source_errors TO authenticated;
GRANT ALL ON public.availability_source_errors TO service_role;
ALTER TABLE public.availability_source_errors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read availability source errors" ON public.availability_source_errors FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));