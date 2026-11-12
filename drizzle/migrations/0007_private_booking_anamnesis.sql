CREATE TABLE public.booking_anamneses (booking_id uuid PRIMARY KEY REFERENCES public.bookings(id), dossier jsonb NOT NULL DEFAULT '{}'::jsonb, version integer NOT NULL DEFAULT 1, updated_by uuid NOT NULL DEFAULT auth.uid(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.booking_anamneses TO authenticated;
GRANT ALL ON public.booking_anamneses TO service_role;
ALTER TABLE public.booking_anamneses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assigned practitioners read anamnesis" ON public.booking_anamneses FOR SELECT TO authenticated USING(public.can_access_booking(booking_id));
CREATE POLICY "assigned practitioners create anamnesis" ON public.booking_anamneses FOR INSERT TO authenticated WITH CHECK(public.can_access_booking(booking_id) AND updated_by=auth.uid());
CREATE POLICY "assigned practitioners edit anamnesis" ON public.booking_anamneses FOR UPDATE TO authenticated USING(public.can_access_booking(booking_id)) WITH CHECK(public.can_access_booking(booking_id) AND updated_by=auth.uid());
CREATE OR REPLACE FUNCTION public.record_anamnesis_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE who text; BEGIN
 SELECT m.display_name INTO who FROM public.team_members m JOIN auth.users u ON lower(u.email)=m.email WHERE u.id=auth.uid() AND m.active;
 IF who IS NULL AND public.has_role(auth.uid(),'admin') THEN who:='Sophie'; END IF;
 INSERT INTO public.booking_history(booking_id,action,actor_id,actor_name) VALUES(NEW.booking_id,'anamnèse',auth.uid(),coalesce(who,'Praticienne authentifiée'));
 RETURN NEW; END $$;
CREATE TRIGGER booking_anamnesis_history AFTER INSERT OR UPDATE ON public.booking_anamneses FOR EACH ROW EXECUTE FUNCTION public.record_anamnesis_history();