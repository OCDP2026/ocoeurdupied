CREATE OR REPLACE FUNCTION public.check_booking_availability()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  day date;
  local_start time;
  local_end time;
  selected public.availability_windows;
  cap integer;
  patient_uuid uuid;
  name_key text;
  phone_key_value text;
  email_key_value text;
  min_block interval;
  effective_end timestamptz;
  legacy_slot boolean := false;
  is_calendar_import boolean := false;
BEGIN
  IF NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status <> 'cancelled'
     AND (NEW.starts_at, NEW.ends_at, NEW.practitioner, NEW.location, NEW.sector, NEW.admin_override)
         IS NOT DISTINCT FROM (OLD.starts_at, OLD.ends_at, OLD.practitioner, OLD.location, OLD.sector, OLD.admin_override) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status <> 'cancelled'
     AND NEW.starts_at = OLD.starts_at AND NEW.ends_at = OLD.ends_at AND NEW.location = OLD.location THEN
    legacy_slot := true;
  END IF;
  is_calendar_import := (
    auth.uid() IS NOT NULL
    AND current_setting('app.calendar_import_actor', true) = auth.uid()::text
    AND public.is_team_member(auth.uid())
    AND NEW.calendar_event_id IS NOT NULL
  );
  IF NEW.admin_override AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin')) THEN
    IF NOT (
      current_setting('app.completed_care_actor', true) = auth.uid()::text
      AND public.is_team_member(auth.uid())
      AND NEW.calendar_event_id IS NULL
    ) AND NOT is_calendar_import AND NOT (
      legacy_slot AND OLD.admin_override
      AND lower(trim(NEW.practitioner)) = lower(trim(OLD.practitioner))
      AND public.is_team_member(auth.uid())
    ) THEN
      NEW.admin_override := false;
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(749315);
  NEW.practitioner_key := lower(trim(NEW.practitioner));
  IF NEW.ends_at <= NEW.starts_at THEN
    RAISE EXCEPTION 'Durée invalide';
  END IF;

  day := (NEW.starts_at AT TIME ZONE 'Europe/Brussels')::date;
  local_start := (NEW.starts_at AT TIME ZONE 'Europe/Brussels')::time;
  local_end := (NEW.ends_at AT TIME ZONE 'Europe/Brussels')::time;
  IF NOT NEW.admin_override AND (NEW.ends_at AT TIME ZONE 'Europe/Brussels')::date <> day THEN
    RAISE EXCEPTION 'Plage sur deux jours refusée';
  END IF;

  min_block := CASE WHEN NEW.location = 'domicile' THEN interval '75 minutes' ELSE interval '60 minutes' END;
  effective_end := CASE WHEN legacy_slot OR is_calendar_import THEN NEW.ends_at ELSE greatest(NEW.ends_at, NEW.starts_at + min_block) END;

  IF NOT NEW.admin_override AND NOT legacy_slot THEN
    IF EXISTS(
      SELECT 1 FROM public.availability_windows w
      JOIN public.team_members m ON m.id = w.member_id
      WHERE lower(m.display_name) = NEW.practitioner_key
        AND m.active AND w.active AND w.kind = 'indisponible'
        AND (cardinality(w.sectors) = 0 OR (NEW.location = 'domicile' AND (NEW.sector IS NULL OR NEW.sector = ANY(w.sectors))))
        AND (w.exception_date = day OR (w.exception_date IS NULL AND w.weekday = extract(dow from day)))
        AND w.starts < (effective_end AT TIME ZONE 'Europe/Brussels')::time
        AND w.ends > local_start
    ) THEN
      RAISE EXCEPTION 'Jour off verrouillé';
    END IF;

    SELECT w.* INTO selected
    FROM public.availability_windows w
    JOIN public.team_members m ON m.id = w.member_id
    WHERE lower(m.display_name) = NEW.practitioner_key
      AND m.active AND w.active
      AND w.kind IN (NEW.location, 'flexible')
      AND w.starts <= local_start
      AND w.ends >= local_end
      AND (w.exception_date = day OR (
        w.exception_date IS NULL
        AND w.weekday = extract(dow from day)
        AND NOT EXISTS(
          SELECT 1 FROM public.availability_windows e
          WHERE e.member_id = m.id AND e.active AND e.kind <> 'indisponible' AND e.exception_date = day
        )
      ))
      AND (NEW.location <> 'domicile' OR cardinality(w.sectors) = 0 OR NEW.sector = ANY(w.sectors))
    ORDER BY (w.kind = 'domicile') DESC
    LIMIT 1;

    IF selected.id IS NULL THEN
      RAISE EXCEPTION 'Aucune plage autorisée';
    END IF;

    IF selected.kind = 'flexible' AND EXISTS(
      SELECT 1 FROM public.bookings b
      WHERE b.id <> NEW.id AND b.status <> 'cancelled'
        AND b.practitioner_key = NEW.practitioner_key
        AND (b.starts_at AT TIME ZONE 'Europe/Brussels')::date = day
        AND (b.starts_at AT TIME ZONE 'Europe/Brussels')::time < selected.ends
        AND (b.ends_at AT TIME ZONE 'Europe/Brussels')::time > selected.starts
        AND b.location <> NEW.location
    ) THEN
      RAISE EXCEPTION 'Cette plage flexible est déjà affectée à un autre lieu';
    END IF;

    IF NEW.location = 'domicile' AND NEW.sector IS NOT NULL AND EXISTS(
      SELECT 1 FROM public.bookings b
      WHERE b.id <> NEW.id
        AND b.status <> 'cancelled'
        AND lower(trim(b.practitioner)) = NEW.practitioner_key
        AND b.location = 'domicile'
        AND b.sector IS NOT NULL
        AND b.sector <> NEW.sector
        AND (b.starts_at AT TIME ZONE 'Europe/Brussels')::date = day
        AND ((b.starts_at AT TIME ZONE 'Europe/Brussels')::time < time '13:00') = (local_start < time '13:00')
    ) THEN
      RAISE EXCEPTION 'Zone géographique déjà engagée sur cette demi-journée';
    END IF;

    NEW.availability_id := selected.id;
  ELSIF legacy_slot AND NOT NEW.admin_override THEN
    NEW.availability_id := OLD.availability_id;
  ELSE
    NEW.availability_id := NULL;
  END IF;

  NEW.reserved_window := tstzrange(NEW.starts_at, effective_end, '[)');

  IF NOT NEW.admin_override AND EXISTS(
    SELECT 1 FROM public.bookings b
    WHERE b.id <> NEW.id
      AND b.status <> 'cancelled'
      AND lower(trim(b.practitioner)) = NEW.practitioner_key
      AND CASE WHEN legacy_slot THEN tstzrange(b.starts_at, b.ends_at, '[)')
        ELSE coalesce(
          b.reserved_window,
          tstzrange(
            b.starts_at,
            greatest(b.ends_at, b.starts_at + CASE WHEN b.location = 'domicile' THEN interval '75 minutes' ELSE interval '60 minutes' END),
            '[)'
          )
        ) END && NEW.reserved_window
  ) THEN
    RAISE EXCEPTION 'Praticienne déjà occupée ou intervalle minimum (1h cabinet / 1h15 domicile) non respecté';
  END IF;

  IF NEW.location = 'cabinet' AND NOT is_calendar_import THEN
    IF NOT NEW.admin_override AND NOT legacy_slot AND NOT EXISTS(
      SELECT 1 FROM public.opening_hours h
      WHERE h.weekday = extract(dow from day)
        AND h.is_open
        AND h.open_time <= local_start
        AND h.close_time >= local_end
    ) THEN
      RAISE EXCEPTION 'Cabinet fermé';
    END IF;

    SELECT capacity INTO cap FROM public.cabinet_resources WHERE id = 'cabinet' FOR UPDATE;
    cap := coalesce(cap, 1);
    IF EXISTS(
      SELECT 1 FROM (
        SELECT NEW.starts_at AS moment
        UNION
        SELECT b.starts_at
        FROM public.bookings b
        WHERE b.id <> NEW.id
          AND b.location = 'cabinet'
          AND b.status <> 'cancelled'
          AND b.starts_at < effective_end
          AND CASE WHEN legacy_slot THEN b.ends_at ELSE greatest(b.ends_at, b.starts_at + interval '60 minutes') END > NEW.starts_at
      ) moments
      WHERE (
        SELECT count(*)
        FROM public.bookings b
        WHERE b.id <> NEW.id
          AND b.location = 'cabinet'
          AND b.status <> 'cancelled'
          AND b.starts_at <= moments.moment
          AND CASE WHEN legacy_slot THEN b.ends_at ELSE greatest(b.ends_at, b.starts_at + interval '60 minutes') END > moments.moment
      ) >= cap
    ) THEN
      RAISE EXCEPTION 'Capacité du cabinet atteinte';
    END IF;
  END IF;

  name_key := lower(regexp_replace(trim(NEW.last_name) || ' ' || trim(NEW.first_name), '\s+', ' ', 'g'));
  phone_key_value := regexp_replace(NEW.phone, '[^0-9]', '', 'g');
  IF phone_key_value LIKE '0032%' THEN
    phone_key_value := '0' || substring(phone_key_value from 5);
  ELSIF phone_key_value LIKE '32%' THEN
    phone_key_value := '0' || substring(phone_key_value from 3);
  END IF;
  email_key_value := lower(trim(coalesce(NEW.email, '')));

  SELECT id INTO patient_uuid
  FROM public.patient_identities i
  WHERE i.normalized_name = name_key
    AND ((phone_key_value <> '' AND i.phone_key = phone_key_value) OR (email_key_value <> '' AND i.email_key = email_key_value))
  LIMIT 1;

  IF patient_uuid IS NULL THEN
    INSERT INTO public.patient_identities(normalized_name, phone_key, email_key)
    VALUES (name_key, phone_key_value, email_key_value)
    RETURNING id INTO patient_uuid;
  END IF;
  NEW.patient_id := patient_uuid;
  RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.enforce_single_cabinet_chair()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  effective_end timestamptz;
BEGIN
  IF NEW.status = 'cancelled' OR NEW.location <> 'cabinet' THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NOT NULL
     AND current_setting('app.calendar_import_actor', true) = auth.uid()::text
     AND public.is_team_member(auth.uid())
     AND NEW.calendar_event_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.starts_at, NEW.ends_at, NEW.location, NEW.status)
     IS NOT DISTINCT FROM (OLD.starts_at, OLD.ends_at, OLD.location, OLD.status) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status <> 'cancelled'
     AND NEW.starts_at = OLD.starts_at AND NEW.ends_at = OLD.ends_at AND NEW.location = OLD.location THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(749315);
  effective_end := greatest(NEW.ends_at, NEW.starts_at + interval '60 minutes');
  IF EXISTS(
    SELECT 1 FROM public.bookings b
    WHERE b.id <> NEW.id
      AND b.location = 'cabinet'
      AND b.status <> 'cancelled'
      AND b.starts_at < effective_end
      AND greatest(b.ends_at, b.starts_at + interval '60 minutes') > NEW.starts_at
  ) THEN
    RAISE EXCEPTION 'Le fauteuil unique est déjà occupé';
  END IF;
  RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.import_calendar_care(
  _practitioner text,
  _calendar_event_id text,
  _location text,
  _starts_at timestamptz,
  _ends_at timestamptz,
  _first_name text,
  _last_name text,
  _birth_date date,
  _address text,
  _phone text,
  _email text,
  _sector text,
  _amount_cents integer,
  _performed boolean,
  _payment_method text DEFAULT NULL
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _booking_id uuid;
  _actor_name text;
  _clean_event_id text;
  _clean_address text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN
    RAISE EXCEPTION 'Accès équipe refusé.' USING ERRCODE = '42501';
  END IF;
  SELECT display_name INTO _actor_name FROM public.team_members WHERE user_id = auth.uid() AND active LIMIT 1;
  IF NOT public.has_role(auth.uid(), 'admin') AND lower(coalesce(_actor_name, '')) <> lower(trim(_practitioner)) THEN
    RAISE EXCEPTION 'Vous pouvez importer uniquement vos propres rendez-vous.' USING ERRCODE = '42501';
  END IF;
  _clean_event_id := trim(coalesce(_calendar_event_id, ''));
  IF length(_clean_event_id) = 0 OR length(_clean_event_id) > 1024 THEN
    RAISE EXCEPTION 'Identifiant d’agenda invalide.';
  END IF;
  IF _practitioner NOT IN ('Peggy', 'Lucie', 'Sophie') OR _location NOT IN ('cabinet', 'domicile') THEN
    RAISE EXCEPTION 'Praticienne ou lieu invalide.';
  END IF;
  IF _starts_at IS NULL OR _ends_at IS NULL OR _ends_at <= _starts_at THEN
    RAISE EXCEPTION 'Date et heure invalides.';
  END IF;
  IF _performed AND (_starts_at AT TIME ZONE 'Europe/Brussels')::date > (now() AT TIME ZONE 'Europe/Brussels')::date THEN
    RAISE EXCEPTION 'Le soin pourra être marqué réalisé à partir du jour du rendez-vous.';
  END IF;
  IF _amount_cents < 0 OR _amount_cents > 10000000 THEN
    RAISE EXCEPTION 'Montant invalide.';
  END IF;
  IF _payment_method IS NOT NULL AND _payment_method NOT IN ('cash', 'payconiq', 'transfer', 'invoice') THEN
    RAISE EXCEPTION 'Moyen d’encaissement invalide.';
  END IF;

  PERFORM pg_advisory_xact_lock(749315);

  SELECT b.id INTO _booking_id
  FROM public.bookings b
  WHERE b.purged_at IS NULL
    AND (
      b.calendar_event_id = _clean_event_id
      OR (
        lower(b.practitioner) = lower(_practitioner)
        AND b.starts_at = _starts_at
        AND b.status <> 'cancelled'
      )
    )
  ORDER BY (b.calendar_event_id = _clean_event_id) DESC
  LIMIT 1;

  IF _booking_id IS NULL THEN
    _clean_address := CASE
      WHEN _location = 'cabinet' THEN 'Eeuwfeestlaan 6, 1860 Meise'
      WHEN length(trim(coalesce(_address, ''))) > 0 THEN trim(_address)
      ELSE 'À compléter (domicile)'
    END;
    PERFORM set_config('app.calendar_import_actor', auth.uid()::text, true);
    INSERT INTO public.bookings(
      practitioner, location, care, starts_at, ends_at, first_name, last_name,
      birth_date, address, phone, email, referral, status, sector, change_reason,
      calendar_event_id, admin_override, last_actor_id, last_actor_name, extra_emails
    ) VALUES (
      _practitioner, _location, 'Soin de pédicure médicale', _starts_at, _ends_at,
      coalesce(nullif(trim(_first_name), ''), 'À compléter'),
      coalesce(nullif(trim(_last_name), ''), 'Patient'),
      coalesce(_birth_date, date '1900-01-01'),
      _clean_address, coalesce(_phone, ''), nullif(trim(coalesce(_email, '')), ''),
      'Google Agenda', 'confirmed', nullif(trim(coalesce(_sector, '')), ''),
      'Importé depuis Google Agenda dans Ma compta',
      _clean_event_id, true, auth.uid(), coalesce(_actor_name, 'Équipe'), '{}'
    ) RETURNING id INTO _booking_id;
    PERFORM set_config('app.calendar_import_actor', '', true);
  END IF;

  INSERT INTO public.booking_accounts(
    booking_id, amount_cents, charge_mode, commission_percent, rent_cents,
    performed, parking_cents, payment_method, updated_by, updated_at
  ) VALUES (
    _booking_id, _amount_cents, 'percentage', 20, 0, _performed, 0, _payment_method, auth.uid(), now()
  )
  ON CONFLICT (booking_id) DO UPDATE SET
    performed = EXCLUDED.performed,
    updated_by = auth.uid(),
    updated_at = now();

  RETURN _booking_id;
END
$function$;

REVOKE ALL ON FUNCTION public.import_calendar_care(text, text, text, timestamptz, timestamptz, text, text, date, text, text, text, text, integer, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_calendar_care(text, text, text, timestamptz, timestamptz, text, text, date, text, text, text, text, integer, boolean, text) TO authenticated;