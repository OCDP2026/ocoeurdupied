CREATE OR REPLACE FUNCTION public.patient_identity_key(_last text, _first text, _birth text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT lower(regexp_replace(trim(_last), '\s+', ' ', 'g')) || '|' || lower(regexp_replace(trim(_first), '\s+', ' ', 'g')) || '|' || _birth $$;
REVOKE ALL ON FUNCTION public.patient_identity_key(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.patient_identity_key(text,text,text) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.find_existing_patient(_last text, _first text, _birth text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE result jsonb; BEGIN
IF NOT public.is_team_member(auth.uid()) THEN RAISE EXCEPTION 'Accès réservé à l’équipe.'; END IF;
SELECT coalesce(jsonb_agg(jsonb_build_object('kind','patient','id',CASE WHEN p.created_by=auth.uid() OR public.has_role(auth.uid(),'admin') THEN p.id ELSE NULL END)), '[]'::jsonb) INTO result FROM public.team_patients p WHERE public.patient_identity_key(p.last_name,p.first_name,p.record->>'naissance')=public.patient_identity_key(_last,_first,_birth);
SELECT result || coalesce(jsonb_agg(jsonb_build_object('kind','booking','id',CASE WHEN public.can_access_clinical(b.id) THEN b.id ELSE NULL END)), '[]'::jsonb) INTO result FROM (SELECT DISTINCT ON (practitioner) id,practitioner FROM public.bookings WHERE public.patient_identity_key(last_name,first_name,birth_date::text)=public.patient_identity_key(_last,_first,_birth) ORDER BY practitioner,starts_at DESC) b;
RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.find_existing_patient(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_existing_patient(text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.prevent_duplicate_team_patient() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE k text; BEGIN
k=public.patient_identity_key(NEW.last_name,NEW.first_name,NEW.record->>'naissance');
IF TG_OP='UPDATE' AND k=public.patient_identity_key(OLD.last_name,OLD.first_name,OLD.record->>'naissance') THEN RETURN NEW; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(k,0));
IF EXISTS(SELECT 1 FROM public.team_patients p WHERE p.id<>NEW.id AND public.patient_identity_key(p.last_name,p.first_name,p.record->>'naissance')=k) OR (TG_OP='INSERT' AND EXISTS(SELECT 1 FROM public.bookings b WHERE public.patient_identity_key(b.last_name,b.first_name,b.birth_date::text)=k)) THEN RAISE EXCEPTION 'PATIENT_EXISTS' USING ERRCODE='23505'; END IF;
RETURN NEW; END $$;
CREATE TRIGGER team_patient_duplicate_guard BEFORE INSERT OR UPDATE OF last_name,first_name,record ON public.team_patients FOR EACH ROW EXECUTE FUNCTION public.prevent_duplicate_team_patient();
CREATE OR REPLACE FUNCTION public.validate_claw_localisation() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ DECLARE dossier jsonb; visit jsonb; side text; finding jsonb; BEGIN
IF TG_TABLE_NAME='team_patients' THEN dossier=NEW.record; ELSE dossier=NEW.dossier; END IF;
FOR visit IN SELECT value FROM jsonb_array_elements(coalesce(dossier->'visits','[]'::jsonb)) LOOP
FOREACH side IN ARRAY ARRAY['gauche','droit'] LOOP
finding=visit->'pieds'->side->'constats'->'orteils';
IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(coalesce(finding->'items','[]'::jsonb)) x WHERE x LIKE 'Griffe%') AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(coalesce(finding->'localisation','[]'::jsonb)) x WHERE x IN ('01 — Hallux','02 — Deuxième orteil','03 — Troisième orteil','04 — Quatrième orteil','05 — Cinquième orteil')) THEN RAISE EXCEPTION 'Veuillez localiser la griffe : choisissez l’orteil concerné.'; END IF;
END LOOP; END LOOP; RETURN NEW; END $$;
CREATE TRIGGER team_patient_claw_guard BEFORE INSERT OR UPDATE OF record ON public.team_patients FOR EACH ROW EXECUTE FUNCTION public.validate_claw_localisation();
CREATE TRIGGER clinical_claw_guard BEFORE INSERT OR UPDATE OF dossier ON public.booking_anamneses FOR EACH ROW EXECUTE FUNCTION public.validate_claw_localisation();