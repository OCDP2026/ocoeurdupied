CREATE OR REPLACE FUNCTION public.check_booking_availability() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$ DECLARE day date; local_start time; local_end time; selected public.availability_windows; cap integer; patient_uuid uuid; name_key text; phone_key_value text; email_key_value text; margin interval; BEGIN
IF NEW.admin_override AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin')) THEN NEW.admin_override:=false; END IF;
IF NEW.status='cancelled' THEN RETURN NEW; END IF;
IF TG_OP='UPDATE' AND OLD.status<>'cancelled' AND (NEW.starts_at,NEW.ends_at,NEW.practitioner,NEW.location,NEW.admin_override) IS NOT DISTINCT FROM (OLD.starts_at,OLD.ends_at,OLD.practitioner,OLD.location,OLD.admin_override) THEN RETURN NEW; END IF;
PERFORM pg_advisory_xact_lock(749315);
NEW.practitioner_key:=lower(trim(NEW.practitioner));
IF NEW.ends_at<=NEW.starts_at THEN RAISE EXCEPTION 'Durée invalide'; END IF;
day:=(NEW.starts_at AT TIME ZONE 'Europe/Brussels')::date; local_start:=(NEW.starts_at AT TIME ZONE 'Europe/Brussels')::time; local_end:=(NEW.ends_at AT TIME ZONE 'Europe/Brussels')::time;
IF (NEW.ends_at AT TIME ZONE 'Europe/Brussels')::date<>day THEN RAISE EXCEPTION 'Plage sur deux jours refusée'; END IF;
IF NOT NEW.admin_override THEN
IF EXISTS(SELECT 1 FROM public.availability_windows w JOIN public.team_members m ON m.id=w.member_id WHERE lower(m.display_name)=NEW.practitioner_key AND m.active AND w.active AND w.kind='indisponible' AND (w.exception_date=day OR (w.exception_date IS NULL AND w.weekday=extract(dow from day))) AND w.starts<local_end AND w.ends>local_start) THEN RAISE EXCEPTION 'Jour off verrouillé'; END IF;
SELECT w.* INTO selected FROM public.availability_windows w JOIN public.team_members m ON m.id=w.member_id WHERE lower(m.display_name)=NEW.practitioner_key AND m.active AND w.active AND w.kind IN (NEW.location,'flexible') AND w.starts<=local_start AND w.ends>=local_end AND (w.exception_date=day OR (w.exception_date IS NULL AND w.weekday=extract(dow from day) AND NOT EXISTS(SELECT 1 FROM public.availability_windows e WHERE e.member_id=m.id AND e.active AND e.exception_date=day))) AND (NEW.location<>'domicile' OR cardinality(w.sectors)=0 OR NEW.sector=ANY(w.sectors)) ORDER BY (w.kind='domicile') DESC LIMIT 1;
IF selected.id IS NULL THEN RAISE EXCEPTION 'Aucune plage autorisée'; END IF;
IF selected.kind='flexible' AND EXISTS(SELECT 1 FROM public.bookings b WHERE b.id<>NEW.id AND b.status<>'cancelled' AND b.practitioner_key=NEW.practitioner_key AND (b.starts_at AT TIME ZONE 'Europe/Brussels')::date=day AND (b.starts_at AT TIME ZONE 'Europe/Brussels')::time<selected.ends AND (b.ends_at AT TIME ZONE 'Europe/Brussels')::time>selected.starts AND b.location<>NEW.location) THEN RAISE EXCEPTION 'Cette plage flexible est déjà affectée à un autre lieu'; END IF;
NEW.availability_id:=selected.id;
ELSE NEW.availability_id:=NULL;
END IF;
margin:=CASE WHEN NEW.location='domicile' AND NOT NEW.admin_override THEN interval '30 minutes' ELSE interval '0' END;
NEW.reserved_window:=tstzrange(NEW.starts_at-margin,NEW.ends_at+margin,'[)');
IF EXISTS(SELECT 1 FROM public.bookings b WHERE b.id<>NEW.id AND b.status<>'cancelled' AND lower(trim(b.practitioner))=NEW.practitioner_key AND CASE WHEN NEW.admin_override OR b.admin_override THEN tstzrange(b.starts_at,b.ends_at,'[)') && tstzrange(NEW.starts_at,NEW.ends_at,'[)') ELSE coalesce(b.reserved_window,tstzrange(b.starts_at,b.ends_at,'[)')) && NEW.reserved_window END) THEN RAISE EXCEPTION 'Praticienne déjà occupée ou marge de trajet insuffisante'; END IF;
IF NEW.location='cabinet' THEN
IF NOT NEW.admin_override AND NOT EXISTS(SELECT 1 FROM public.opening_hours h WHERE h.weekday=extract(dow from day) AND h.is_open AND h.open_time<=local_start AND h.close_time>=local_end) THEN RAISE EXCEPTION 'Cabinet fermé'; END IF;
SELECT capacity INTO cap FROM public.cabinet_resources WHERE id='cabinet' FOR UPDATE; cap:=coalesce(cap,1);
IF EXISTS(SELECT 1 FROM (SELECT NEW.starts_at as moment UNION SELECT b.starts_at FROM public.bookings b WHERE b.id<>NEW.id AND b.location='cabinet' AND b.status<>'cancelled' AND b.starts_at<NEW.ends_at AND b.ends_at>NEW.starts_at) moments WHERE (SELECT count(*) FROM public.bookings b WHERE b.id<>NEW.id AND b.location='cabinet' AND b.status<>'cancelled' AND b.starts_at<=moments.moment AND b.ends_at>moments.moment)>=cap) THEN RAISE EXCEPTION 'Capacité du cabinet atteinte'; END IF;
END IF;
name_key:=lower(regexp_replace(trim(NEW.last_name)||' '||trim(NEW.first_name),'\s+',' ','g')); phone_key_value:=regexp_replace(NEW.phone,'[^0-9]','','g'); IF phone_key_value LIKE '0032%' THEN phone_key_value:='0'||substring(phone_key_value from 5); ELSIF phone_key_value LIKE '32%' THEN phone_key_value:='0'||substring(phone_key_value from 3); END IF; email_key_value:=lower(trim(coalesce(NEW.email,'')));
SELECT id INTO patient_uuid FROM public.patient_identities i WHERE i.normalized_name=name_key AND ((phone_key_value<>'' AND i.phone_key=phone_key_value) OR (email_key_value<>'' AND i.email_key=email_key_value)) LIMIT 1;
IF patient_uuid IS NULL THEN INSERT INTO public.patient_identities(normalized_name,phone_key,email_key) VALUES(name_key,phone_key_value,email_key_value) RETURNING id INTO patient_uuid; END IF; NEW.patient_id:=patient_uuid;
RETURN NEW; END $function$;
REVOKE ALL ON FUNCTION public.check_booking_availability() FROM PUBLIC,anon,authenticated;
ALTER TABLE public.bookings DROP CONSTRAINT bookings_travel_no_overlap;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_travel_no_overlap EXCLUDE USING gist (practitioner_key WITH =, reserved_window WITH &&) WHERE (status<>'cancelled' AND NOT admin_override);