CREATE OR REPLACE FUNCTION public.guard_admin_practitioner_assignment() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE old_document jsonb; new_document jsonb; changed boolean := false;
BEGIN
 IF TG_TABLE_NAME = 'bookings' THEN changed := NEW.practitioner IS DISTINCT FROM OLD.practitioner;
 ELSIF TG_TABLE_NAME = 'team_patients' THEN
   changed := NEW.practitioner IS DISTINCT FROM OLD.practitioner;
   old_document := OLD.record; new_document := NEW.record;
 ELSE old_document := OLD.dossier; new_document := NEW.dossier;
 END IF;
 IF old_document IS NOT NULL THEN
   changed := changed OR EXISTS (
     SELECT 1 FROM jsonb_array_elements(coalesce(old_document->'visits','[]'::jsonb)) o
     JOIN jsonb_array_elements(coalesce(new_document->'visits','[]'::jsonb)) n ON o->>'id'=n->>'id'
     WHERE coalesce(o->>'praticienne','') IS DISTINCT FROM coalesce(n->>'praticienne','')
   );
 END IF;
 IF changed AND NOT (coalesce(public.is_team_member(auth.uid()),false) AND coalesce(public.has_role(auth.uid(),'admin'),false)) THEN
   RAISE EXCEPTION 'Le changement de praticienne est réservé à Admin.' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER admin_booking_practitioner_guard BEFORE UPDATE OF practitioner ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.guard_admin_practitioner_assignment();
CREATE TRIGGER admin_patient_practitioner_guard BEFORE UPDATE OF practitioner,record ON public.team_patients FOR EACH ROW EXECUTE FUNCTION public.guard_admin_practitioner_assignment();
CREATE TRIGGER admin_visit_practitioner_guard BEFORE UPDATE OF dossier ON public.booking_anamneses FOR EACH ROW EXECUTE FUNCTION public.guard_admin_practitioner_assignment();