CREATE OR REPLACE FUNCTION public.can_access_clinical(_booking_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_team_member(auth.uid()) AND (public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.bookings b JOIN public.team_members m ON lower(m.display_name)=lower(b.practitioner) WHERE b.id=_booking_id AND m.user_id=auth.uid() AND m.active AND (public.has_role(auth.uid(),'praticienne') OR public.has_role(auth.uid(),'renfort')))) $$;
CREATE OR REPLACE FUNCTION public.can_access_standalone_photos(_patient_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_team_member(auth.uid()) AND EXISTS(SELECT 1 FROM public.team_patients p WHERE p.id=_patient_id AND (public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.team_members m WHERE m.user_id=auth.uid() AND m.active AND lower(m.display_name)=lower(p.practitioner) AND (public.has_role(auth.uid(),'praticienne') OR public.has_role(auth.uid(),'renfort'))))) $$;
CREATE OR REPLACE FUNCTION public.can_manage_clinical_share(_booking_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_team_member(auth.uid()) AND public.has_role(auth.uid(),'admin') $$;
ALTER POLICY "team reads own patients" ON public.team_patients USING(public.can_access_standalone_photos(id));
ALTER POLICY "team updates own patients" ON public.team_patients USING(public.can_access_standalone_photos(id)) WITH CHECK(public.is_team_member(auth.uid()) AND (public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.team_members m WHERE m.user_id=auth.uid() AND m.active AND lower(m.display_name)=lower(practitioner))));
ALTER POLICY "team creates patients" ON public.team_patients WITH CHECK(public.is_team_member(auth.uid()) AND created_by=auth.uid() AND (public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.team_members m WHERE m.user_id=auth.uid() AND m.active AND lower(m.display_name)=lower(practitioner))));
CREATE OR REPLACE FUNCTION public.record_photo_consent() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE d jsonb; old_d jsonb; v jsonb; ov jsonb; result jsonb='[]'::jsonb; c jsonb; actor text; BEGIN IF TG_TABLE_NAME='team_patients' THEN d=NEW.record; IF TG_OP='UPDATE' THEN old_d=OLD.record; END IF; ELSE d=NEW.dossier; IF TG_OP='UPDATE' THEN old_d=OLD.dossier; END IF; END IF;
SELECT display_name INTO actor FROM public.team_members WHERE user_id=auth.uid() AND active LIMIT 1;
FOR v IN SELECT value FROM jsonb_array_elements(coalesce(d->'visits','[]'::jsonb)) LOOP
SELECT value INTO ov FROM jsonb_array_elements(coalesce(old_d->'visits','[]'::jsonb)) WHERE value->>'id'=v->>'id' LIMIT 1;
c=v->'photoConsent';
IF c IS NOT NULL AND c IS DISTINCT FROM ov->'photoConsent' THEN
IF coalesce(c->>'method','')='' OR coalesce(c->>'at','')='' OR coalesce(c->>'practitioner','')='' THEN RAISE EXCEPTION 'Complétez la méthode, la date et la praticienne de l’autorisation photo'; END IF;
PERFORM (c->>'at')::timestamptz;
v=jsonb_set(v,'{photoConsent}',c || jsonb_build_object('recordedBy',coalesce(actor,'Système'),'recordedAt',now()));
END IF;
IF (jsonb_array_length(coalesce(v->'photosAvant','[]'::jsonb))>0 OR jsonb_array_length(coalesce(v->'photosApres','[]'::jsonb))>0 OR jsonb_array_length(coalesce(v->'photosPansement','[]'::jsonb))>0) AND (ov IS NULL OR v->'photosAvant' IS DISTINCT FROM ov->'photosAvant' OR v->'photosApres' IS DISTINCT FROM ov->'photosApres' OR v->'photosPansement' IS DISTINCT FROM ov->'photosPansement') AND (coalesce(c->>'granted','false')<>'true' OR coalesce(c->>'method','')='' OR coalesce(c->>'at','')='' OR coalesce(c->>'practitioner','')='') THEN RAISE EXCEPTION 'Renseignez l’autorisation du patient avant d’enregistrer les photos'; END IF;
result=result || jsonb_build_array(v);
END LOOP;
d=jsonb_set(d,'{visits}',result);
IF TG_TABLE_NAME='team_patients' THEN NEW.record=d; ELSE NEW.dossier=d; END IF; RETURN NEW; END $$;
CREATE TRIGGER photo_consent_patient BEFORE INSERT OR UPDATE ON public.team_patients FOR EACH ROW EXECUTE FUNCTION public.record_photo_consent();
CREATE TRIGGER photo_consent_clinical BEFORE INSERT OR UPDATE ON public.booking_anamneses FOR EACH ROW EXECUTE FUNCTION public.record_photo_consent();