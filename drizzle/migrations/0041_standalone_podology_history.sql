CREATE TABLE public.team_patient_revisions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), patient_id uuid NOT NULL, record jsonb NOT NULL, actor_id uuid, recorded_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.team_patient_revisions TO authenticated;
GRANT ALL ON public.team_patient_revisions TO service_role;
ALTER TABLE public.team_patient_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "clinical standalone history reads" ON public.team_patient_revisions FOR SELECT TO authenticated USING(public.can_access_standalone_photos(patient_id));
CREATE OR REPLACE FUNCTION public.capture_team_patient_revision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.team_patient_revisions(patient_id,record,actor_id) VALUES(NEW.id,NEW.record,auth.uid()); RETURN NEW; END $$;
CREATE TRIGGER team_patient_revision AFTER INSERT OR UPDATE ON public.team_patients FOR EACH ROW EXECUTE FUNCTION public.capture_team_patient_revision();