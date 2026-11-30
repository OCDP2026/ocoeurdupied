CREATE OR REPLACE FUNCTION public.guard_admin_practitioner_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 old_document jsonb; new_document jsonb; changed boolean := false;
 practitioner_changed boolean := false; allowed_actor boolean := false;
BEGIN
 IF TG_TABLE_NAME='bookings' THEN
  practitioner_changed := NEW.practitioner IS DISTINCT FROM OLD.practitioner;
  changed := practitioner_changed;
 ELSIF TG_TABLE_NAME='team_patients' THEN
  practitioner_changed := NEW.practitioner IS DISTINCT FROM OLD.practitioner;
  changed := practitioner_changed;
  old_document := OLD.record; new_document := NEW.record;
 ELSE
  old_document := OLD.dossier; new_document := NEW.dossier;
 END IF;
 IF old_document IS NOT NULL THEN
  changed := changed OR EXISTS (
   SELECT 1 FROM jsonb_array_elements(coalesce(old_document->'visits','[]'::jsonb)) o
   JOIN jsonb_array_elements(coalesce(new_document->'visits','[]'::jsonb)) n ON o->>'id'=n->>'id'
   WHERE coalesce(o->>'praticienne','') IS DISTINCT FROM coalesce(n->>'praticienne','')
  );
 END IF;
 IF changed THEN
  allowed_actor := coalesce(public.is_team_member(auth.uid()),false) AND (
   coalesce(public.has_role(auth.uid(),'admin'),false) OR coalesce(public.has_role(auth.uid(),'responsable'),false)
   OR coalesce(public.has_role(auth.uid(),'praticienne'),false) OR coalesce(public.has_role(auth.uid(),'renfort'),false)
  );
  IF NOT allowed_actor THEN RAISE EXCEPTION 'Le changement de praticienne est réservé à l’équipe autorisée.' USING ERRCODE='42501'; END IF;
  IF TG_TABLE_NAME='bookings' THEN
   IF NOT (public.can_access_booking(OLD.id) OR (OLD.status='changing' AND OLD.operation_id IS NOT NULL AND OLD.last_actor_id=auth.uid())) THEN
    RAISE EXCEPTION 'Vous ne pouvez modifier que vos propres rendez-vous.' USING ERRCODE='42501';
   END IF;
  ELSIF TG_TABLE_NAME='team_patients' THEN
   IF NOT (public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.team_members m WHERE m.user_id=auth.uid() AND m.active AND lower(m.display_name)=lower(OLD.practitioner))) THEN
    RAISE EXCEPTION 'Vous ne pouvez modifier que vos propres fiches.' USING ERRCODE='42501';
   END IF;
  ELSE
   IF NOT public.can_access_clinical(OLD.booking_id) THEN RAISE EXCEPTION 'Accès au dossier refusé.' USING ERRCODE='42501'; END IF;
  END IF;
  IF practitioner_changed AND NEW.practitioner IS NOT NULL AND NOT EXISTS (
   SELECT 1 FROM public.team_members tm JOIN public.user_roles ur ON ur.user_id=tm.user_id
   WHERE tm.active AND lower(tm.display_name)=lower(NEW.practitioner) AND ur.role::text IN ('admin','responsable','praticienne','renfort')
  ) THEN RAISE EXCEPTION 'Praticienne destinataire invalide.' USING ERRCODE='22023'; END IF;
 END IF;
 RETURN NEW;
END $$;
COMMENT ON FUNCTION public.guard_admin_practitioner_assignment() IS 'Validate active practitioner destinations independently of caller role-row visibility; verify original assigned access before every reassignment. Outer RLS still applies.';