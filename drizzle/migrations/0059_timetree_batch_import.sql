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
  is_timetree_import boolean := false;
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
  is_timetree_import := (
    auth.uid() IS NOT NULL
    AND current_setting('app.timetree_import_actor', true) = auth.uid()::text
    AND public.is_team_member(auth.uid())
    AND public.has_role(auth.uid(), 'admin')
  );
  IF NEW.admin_override AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin')) THEN
    IF NOT (
      current_setting('app.completed_care_actor', true) = auth.uid()::text
      AND public.is_team_member(auth.uid())
      AND NEW.calendar_event_id IS NULL
    ) AND NOT is_calendar_import AND NOT is_timetree_import AND NOT (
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
  effective_end := CASE WHEN legacy_slot OR is_calendar_import OR is_timetree_import THEN NEW.ends_at ELSE greatest(NEW.ends_at, NEW.starts_at + min_block) END;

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

  IF NEW.location = 'cabinet' AND NOT is_calendar_import AND NOT is_timetree_import THEN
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
  IF auth.uid() IS NOT NULL
     AND current_setting('app.timetree_import_actor', true) = auth.uid()::text
     AND public.is_team_member(auth.uid())
     AND public.has_role(auth.uid(), 'admin') THEN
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

CREATE OR REPLACE FUNCTION public.import_timetree_booking(
  _practitioner text,
  _status text,
  _location text,
  _starts_at timestamp with time zone,
  _ends_at timestamp with time zone,
  _last_name text,
  _first_name text,
  _birth_date date DEFAULT NULL,
  _address text DEFAULT '',
  _sector text DEFAULT '',
  _comments text DEFAULT '',
  _referral text DEFAULT 'Import TimeTree',
  _amount_cents integer DEFAULT 5000,
  _performed boolean DEFAULT true
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _actor_name text;
  _booking_id uuid;
  _existing record;
  _booking_created boolean := false;
  _patient_exists boolean := false;
  _clean_last text;
  _clean_first text;
  _clean_address text;
  _clean_comments text;
  _effective_birth date;
  _effective_performed boolean;
  _effective_amount integer;
  _norm_last text;
  _norm_first text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Import TimeTree réservé à l’administration.' USING ERRCODE = '42501';
  END IF;

  IF _practitioner NOT IN ('Peggy', 'Lucie', 'Sophie', 'À vérifier') THEN
    RAISE EXCEPTION 'Praticienne invalide.';
  END IF;
  IF _status NOT IN ('confirmed', 'cancelled') THEN
    RAISE EXCEPTION 'Statut invalide.';
  END IF;
  IF _location NOT IN ('cabinet', 'domicile') THEN
    RAISE EXCEPTION 'Lieu invalide.';
  END IF;
  IF _starts_at IS NULL OR _ends_at IS NULL OR _ends_at <= _starts_at THEN
    RAISE EXCEPTION 'Date et heure invalides.';
  END IF;
  IF _amount_cents < 0 OR _amount_cents > 10000000 THEN
    RAISE EXCEPTION 'Montant invalide.';
  END IF;

  SELECT display_name INTO _actor_name
  FROM public.team_members
  WHERE user_id = auth.uid() AND active
  LIMIT 1;

  _clean_last := trim(coalesce(_last_name, ''));
  _clean_first := trim(coalesce(_first_name, ''));
  IF _clean_last = '' AND _clean_first = '' THEN
    _clean_last := 'Patient';
    _clean_first := 'À compléter';
  END IF;
  _clean_address := trim(coalesce(_address, ''));
  _clean_comments := trim(coalesce(_comments, ''));
  _effective_birth := coalesce(_birth_date, date '1900-01-01');
  _effective_performed := CASE WHEN _status = 'cancelled' THEN false ELSE (_performed AND _starts_at <= now()) END;
  _effective_amount := CASE WHEN _status = 'cancelled' THEN 0 ELSE _amount_cents END;
  _norm_last := lower(regexp_replace(_clean_last, '\s+', ' ', 'g'));
  _norm_first := lower(regexp_replace(_clean_first, '\s+', ' ', 'g'));

  PERFORM pg_advisory_xact_lock(749315);

  SELECT EXISTS(
    SELECT 1 FROM public.bookings b
    WHERE b.purged_at IS NULL
      AND lower(regexp_replace(trim(b.last_name), '\s+', ' ', 'g')) = _norm_last
      AND lower(regexp_replace(trim(b.first_name), '\s+', ' ', 'g')) = _norm_first
      AND (_birth_date IS NULL OR b.birth_date = date '1900-01-01' OR b.birth_date = _birth_date)
  ) OR EXISTS(
    SELECT 1 FROM public.team_patients tp
    WHERE lower(regexp_replace(trim(tp.last_name), '\s+', ' ', 'g')) = _norm_last
      AND lower(regexp_replace(trim(tp.first_name), '\s+', ' ', 'g')) = _norm_first
      AND (_birth_date IS NULL OR coalesce(tp.record->>'naissance', '') IN ('', _birth_date::text))
  ) INTO _patient_exists;

  SELECT b.id, b.practitioner, b.birth_date, b.address, b.access_notes, b.notes, b.status
  INTO _existing
  FROM public.bookings b
  WHERE b.purged_at IS NULL
    AND abs(extract(epoch FROM (b.starts_at - _starts_at))) < 60
    AND lower(regexp_replace(trim(b.last_name), '\s+', ' ', 'g')) = _norm_last
    AND lower(regexp_replace(trim(b.first_name), '\s+', ' ', 'g')) = _norm_first
    AND (
      lower(b.practitioner) = lower(_practitioner)
      OR b.practitioner = 'À vérifier'
      OR _practitioner = 'À vérifier'
    )
  ORDER BY (lower(b.practitioner) = lower(_practitioner)) DESC
  LIMIT 1;

  PERFORM set_config('app.timetree_import_actor', auth.uid()::text, true);

  IF _existing.id IS NOT NULL THEN
    _booking_id := _existing.id;
    UPDATE public.bookings SET
      practitioner = CASE
        WHEN _existing.practitioner = 'À vérifier' AND _practitioner IN ('Peggy', 'Lucie', 'Sophie') THEN _practitioner
        ELSE _existing.practitioner
      END,
      birth_date = CASE
        WHEN _existing.birth_date = date '1900-01-01' AND _birth_date IS NOT NULL THEN _birth_date
        ELSE _existing.birth_date
      END,
      address = CASE
        WHEN length(trim(coalesce(_existing.address, ''))) = 0 AND length(_clean_address) > 0 THEN _clean_address
        ELSE _existing.address
      END,
      access_notes = CASE
        WHEN length(_clean_comments) > 0 AND coalesce(_existing.access_notes, '') = '' THEN _clean_comments
        ELSE _existing.access_notes
      END,
      notes = CASE
        WHEN length(_clean_comments) > 0 AND coalesce(_existing.notes, '') = '' THEN _clean_comments
        ELSE _existing.notes
      END,
      status = CASE
        WHEN _status = 'cancelled' THEN 'cancelled'
        ELSE _existing.status
      END,
      cancelled_at = CASE
        WHEN _status = 'cancelled' AND _existing.status <> 'cancelled' THEN now()
        ELSE cancelled_at
      END,
      last_actor_id = auth.uid(),
      last_actor_name = coalesce(_actor_name, 'Admin')
    WHERE id = _booking_id;
  ELSE
    _booking_created := true;
    INSERT INTO public.bookings(
      practitioner, location, care, starts_at, ends_at, first_name, last_name,
      birth_date, address, phone, email, referral, notes, access_notes, status,
      cancelled_at, sector, change_reason, admin_override, last_actor_id, last_actor_name, extra_emails
    ) VALUES (
      _practitioner,
      _location,
      'Soin de pédicure médicale',
      _starts_at,
      _ends_at,
      _clean_first,
      _clean_last,
      _effective_birth,
      _clean_address,
      '',
      NULL,
      coalesce(nullif(trim(_referral), ''), 'Import TimeTree'),
      nullif(_clean_comments, ''),
      nullif(_clean_comments, ''),
      _status,
      CASE WHEN _status = 'cancelled' THEN now() ELSE NULL END,
      nullif(trim(coalesce(_sector, '')), ''),
      CASE WHEN _status = 'cancelled' THEN 'Import TimeTree — Annulé / Lapin' ELSE 'Import TimeTree' END,
      true,
      auth.uid(),
      coalesce(_actor_name, 'Admin'),
      '{}'
    ) RETURNING id INTO _booking_id;
  END IF;

  PERFORM set_config('app.timetree_import_actor', '', true);

  INSERT INTO public.booking_accounts(
    booking_id, amount_cents, charge_mode, commission_percent, rent_cents,
    performed, parking_cents, updated_by, updated_at
  ) VALUES (
    _booking_id, _effective_amount, 'percentage', 20, 0,
    _effective_performed, 0, auth.uid(), now()
  )
  ON CONFLICT (booking_id) DO UPDATE SET
    performed = CASE WHEN _status = 'cancelled' THEN false ELSE booking_accounts.performed END,
    amount_cents = CASE WHEN _status = 'cancelled' THEN 0 ELSE booking_accounts.amount_cents END,
    updated_by = auth.uid(),
    updated_at = now();

  RETURN jsonb_build_object(
    'booking_id', _booking_id,
    'booking_created', _booking_created,
    'patient_action', CASE WHEN _patient_exists THEN 'updated' ELSE 'created' END
  );
END
$function$;

GRANT EXECUTE ON FUNCTION public.import_timetree_booking(
  text, text, text, timestamp with time zone, timestamp with time zone,
  text, text, date, text, text, text, text, integer, boolean
) TO authenticated, service_role;