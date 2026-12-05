CREATE OR REPLACE FUNCTION public.import_timetree_booking(
  _practitioner text,
  _status text,
  _location text,
  _starts_at timestamp with time zone,
  _ends_at timestamp with time zone,
  _last_name text,
  _first_name text,
  _birth_date date DEFAULT NULL::date,
  _address text DEFAULT ''::text,
  _sector text DEFAULT ''::text,
  _comments text DEFAULT ''::text,
  _referral text DEFAULT 'Import TimeTree'::text,
  _amount_cents integer DEFAULT 5000,
  _performed boolean DEFAULT true,
  _phone text DEFAULT ''::text,
  _email text DEFAULT NULL::text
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
  _known record;
  _known_tp record;
  _booking_created boolean := false;
  _patient_exists boolean := false;
  _clean_last text;
  _clean_first text;
  _clean_address text;
  _clean_comments text;
  _clean_phone text;
  _clean_email text;
  _effective_birth date;
  _effective_performed boolean;
  _effective_amount integer;
  _incoming_raw boolean;
  _existing_raw boolean;
  _derived_origin text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Import TimeTree réservé à l’administration.' USING ERRCODE = '42501';
  END IF;
  IF _practitioner NOT IN ('Peggy', 'Lucie', 'Sophie', 'À vérifier') THEN RAISE EXCEPTION 'Praticienne invalide.'; END IF;
  IF _status NOT IN ('confirmed', 'cancelled') THEN RAISE EXCEPTION 'Statut invalide.'; END IF;
  IF _location NOT IN ('cabinet', 'domicile') THEN RAISE EXCEPTION 'Lieu invalide.'; END IF;
  IF _starts_at IS NULL OR _ends_at IS NULL OR _ends_at <= _starts_at THEN RAISE EXCEPTION 'Date et heure invalides.'; END IF;
  IF _amount_cents < 0 OR _amount_cents > 10000000 THEN RAISE EXCEPTION 'Montant invalide.'; END IF;

  SELECT display_name INTO _actor_name FROM public.team_members WHERE user_id = auth.uid() AND active LIMIT 1;
  _clean_last := trim(coalesce(_last_name, ''));
  _clean_first := trim(coalesce(_first_name, ''));
  IF _clean_last = '' AND _clean_first = '' THEN _clean_last := 'Patient'; _clean_first := 'À compléter'; END IF;
  _clean_address := trim(coalesce(_address, ''));
  _clean_comments := trim(coalesce(_comments, ''));
  _clean_phone := trim(coalesce(_phone, ''));
  _clean_email := lower(trim(coalesce(_email, '')));
  _effective_birth := coalesce(_birth_date, date '1900-01-01');
  _effective_performed := CASE WHEN _status = 'cancelled' THEN false ELSE (_performed AND _starts_at <= now()) END;
  _effective_amount := CASE WHEN _status = 'cancelled' THEN 0 ELSE _amount_cents END;
  _incoming_raw := _clean_comments ~* '/\s*Phone\s*:' AND _clean_comments ~* '/\s*Email\s*:';
  _derived_origin := CASE WHEN lower(trim(coalesce(_referral, ''))) = 'doctoranytime' THEN 'doctoranytime' ELSE 'timetree' END;

  PERFORM pg_advisory_xact_lock(749315);

  SELECT EXISTS(
    SELECT 1 FROM public.bookings b
    WHERE b.purged_at IS NULL
      AND public.normalized_patient_name(b.last_name,b.first_name)=public.normalized_patient_name(_clean_last,_clean_first)
      AND (b.birth_date=date '1900-01-01' OR _effective_birth=date '1900-01-01' OR b.birth_date=_effective_birth)
  ) OR EXISTS(
    SELECT 1 FROM public.team_patients tp
    WHERE public.normalized_patient_name(tp.last_name,tp.first_name)=public.normalized_patient_name(_clean_last,_clean_first)
      AND (coalesce(nullif(tp.record->>'naissance', '1900-01-01'), '') = '' OR _effective_birth=date '1900-01-01' OR tp.record->>'naissance'=_effective_birth::text)
  ) INTO _patient_exists;

  SELECT b.id, b.practitioner, b.birth_date, b.address, b.access_notes, b.notes, b.status,
    b.phone, b.email, b.extra_emails, b.origin,
    (coalesce(b.access_notes, '') ~* '/\s*Phone\s*:' AND coalesce(b.access_notes, '') ~* '/\s*Email\s*:') AS raw_doctoranytime
  INTO _existing
  FROM public.bookings b
  WHERE b.purged_at IS NULL
    AND public.normalized_patient_name(b.last_name,b.first_name)=public.normalized_patient_name(_clean_last,_clean_first)
    AND (b.birth_date=date '1900-01-01' OR _effective_birth=date '1900-01-01' OR b.birth_date=_effective_birth)
    AND (
      abs(extract(epoch FROM (b.starts_at - _starts_at))) < 60
      OR (
        (b.starts_at AT TIME ZONE 'Europe/Brussels')::date = (_starts_at AT TIME ZONE 'Europe/Brussels')::date
        AND (_incoming_raw OR (coalesce(b.access_notes, '') ~* '/\s*Phone\s*:' AND coalesce(b.access_notes, '') ~* '/\s*Email\s*:'))
      )
    )
    AND (
      lower(b.practitioner) = lower(_practitioner) OR b.practitioner = 'À vérifier' OR _practitioner = 'À vérifier'
      OR _incoming_raw OR (coalesce(b.access_notes, '') ~* '/\s*Phone\s*:' AND coalesce(b.access_notes, '') ~* '/\s*Email\s*:')
    )
  ORDER BY
    (coalesce(b.access_notes, '') ~* '/\s*Phone\s*:' AND coalesce(b.access_notes, '') ~* '/\s*Email\s*:') ASC,
    (lower(b.practitioner) = lower(_practitioner)) DESC,
    abs(extract(epoch FROM (b.starts_at - _starts_at))) ASC
  LIMIT 1;

  _existing_raw := coalesce(_existing.raw_doctoranytime, false);
  PERFORM set_config('app.timetree_import_actor', auth.uid()::text, true);

  IF _existing.id IS NOT NULL THEN
    _booking_id := _existing.id;
    UPDATE public.bookings SET
      practitioner = CASE
        WHEN _existing.practitioner = 'À vérifier' AND _practitioner IN ('Peggy', 'Lucie', 'Sophie') THEN _practitioner
        WHEN _existing_raw AND NOT _incoming_raw AND _practitioner IN ('Peggy', 'Lucie', 'Sophie') THEN _practitioner
        ELSE _existing.practitioner
      END,
      birth_date = CASE WHEN _existing.birth_date = date '1900-01-01' AND _effective_birth <> date '1900-01-01' THEN _effective_birth ELSE _existing.birth_date END,
      address = CASE WHEN length(trim(coalesce(_existing.address, ''))) = 0 AND length(_clean_address) > 0 THEN _clean_address ELSE _existing.address END,
      phone = CASE WHEN length(trim(coalesce(_existing.phone, ''))) = 0 THEN _clean_phone ELSE _existing.phone END,
      email = CASE WHEN coalesce(_existing.email, '') = '' AND _clean_email <> '' THEN _clean_email ELSE _existing.email END,
      extra_emails = CASE
        WHEN _clean_email <> '' AND lower(coalesce(_existing.email, '')) <> _clean_email AND NOT (_clean_email = ANY(coalesce(_existing.extra_emails, '{}'))) THEN array_append(coalesce(_existing.extra_emails, '{}'), _clean_email)
        ELSE coalesce(_existing.extra_emails, '{}')
      END,
      access_notes = public.append_unique_note(
        public.append_unique_note(
          public.append_unique_note(_existing.access_notes, _clean_comments),
          CASE WHEN _clean_phone <> '' AND trim(coalesce(_existing.phone, '')) <> '' AND trim(_existing.phone) <> _clean_phone THEN 'Autre téléphone : ' || _clean_phone ELSE '' END
        ),
        CASE WHEN _clean_address <> '' AND trim(coalesce(_existing.address, '')) <> '' AND trim(_existing.address) <> _clean_address THEN 'Autre adresse importée : ' || _clean_address ELSE '' END
      ),
      notes = public.append_unique_note(_existing.notes, _clean_comments),
      status = CASE WHEN _status = 'cancelled' THEN 'cancelled' ELSE _existing.status END,
      cancelled_at = CASE WHEN _status = 'cancelled' AND _existing.status <> 'cancelled' THEN now() ELSE cancelled_at END,
      origin = coalesce(_existing.origin, _derived_origin),
      last_actor_id = auth.uid(),
      last_actor_name = coalesce(_actor_name, 'Admin')
    WHERE id = _booking_id;
  ELSE
    -- Inherit protected contact details from the patient's latest known booking / fiche when omitted in TimeTree.
    SELECT b.birth_date, b.phone, b.email, b.address, b.location
    INTO _known
    FROM public.bookings b
    WHERE b.purged_at IS NULL
      AND public.normalized_patient_name(b.last_name,b.first_name)=public.normalized_patient_name(_clean_last,_clean_first)
      AND (b.birth_date=date '1900-01-01' OR _effective_birth=date '1900-01-01' OR b.birth_date=_effective_birth)
    ORDER BY
      (coalesce(b.email, '') <> '') DESC,
      (length(trim(coalesce(b.phone, ''))) > 0) DESC,
      (b.birth_date <> date '1900-01-01') DESC,
      b.starts_at DESC
    LIMIT 1;

    IF _known IS NOT NULL THEN
      IF _effective_birth = date '1900-01-01' AND _known.birth_date <> date '1900-01-01' THEN
        _effective_birth := _known.birth_date;
      END IF;
      IF _clean_phone = '' AND length(trim(coalesce(_known.phone, ''))) > 0 THEN
        _clean_phone := trim(_known.phone);
      END IF;
      IF _clean_email = '' AND length(trim(coalesce(_known.email, ''))) > 0 THEN
        _clean_email := lower(trim(_known.email));
      END IF;
      IF _clean_address = '' AND _location = 'domicile' AND _known.location = 'domicile'
         AND length(trim(coalesce(_known.address, ''))) > 0
         AND lower(trim(_known.address)) NOT IN ('ô coeur du pied', 'o coeur du pied', 'cabinet') THEN
        _clean_address := trim(_known.address);
      END IF;
    END IF;

    IF _effective_birth = date '1900-01-01' OR _clean_phone = '' OR _clean_email = '' OR (_clean_address = '' AND _location = 'domicile') THEN
      SELECT
        nullif(trim(coalesce(tp.record->>'naissance', '')), '') AS naissance,
        trim(coalesce(tp.record->>'tel', '')) AS tel,
        lower(trim(coalesce(tp.record->>'email', ''))) AS email,
        trim(coalesce(tp.record->>'adresse', '')) AS adresse
      INTO _known_tp
      FROM public.team_patients tp
      WHERE public.normalized_patient_name(tp.last_name,tp.first_name)=public.normalized_patient_name(_clean_last,_clean_first)
        AND (coalesce(nullif(tp.record->>'naissance', '1900-01-01'), '') = '' OR _effective_birth=date '1900-01-01' OR tp.record->>'naissance'=_effective_birth::text)
      ORDER BY tp.updated_at DESC
      LIMIT 1;

      IF _known_tp IS NOT NULL THEN
        IF _effective_birth = date '1900-01-01' AND _known_tp.naissance ~ '^\d{4}-\d{2}-\d{2}$' AND _known_tp.naissance <> '1900-01-01' THEN
          _effective_birth := _known_tp.naissance::date;
        END IF;
        IF _clean_phone = '' AND _known_tp.tel <> '' THEN _clean_phone := _known_tp.tel; END IF;
        IF _clean_email = '' AND _known_tp.email <> '' THEN _clean_email := _known_tp.email; END IF;
        IF _clean_address = '' AND _location = 'domicile' AND _known_tp.adresse <> '' THEN _clean_address := _known_tp.adresse; END IF;
      END IF;
    END IF;

    _booking_created := true;
    INSERT INTO public.bookings(
      practitioner, location, care, starts_at, ends_at, first_name, last_name,
      birth_date, address, phone, email, referral, notes, access_notes, status,
      cancelled_at, sector, change_reason, admin_override, last_actor_id, last_actor_name, extra_emails, origin
    ) VALUES (
      _practitioner, _location, 'Soin de pédicure médicale', _starts_at, _ends_at,
      _clean_first, _clean_last, _effective_birth, _clean_address, _clean_phone, nullif(_clean_email, ''),
      coalesce(nullif(trim(_referral), ''), 'Import TimeTree'), nullif(_clean_comments, ''), nullif(_clean_comments, ''),
      _status, CASE WHEN _status = 'cancelled' THEN now() ELSE NULL END, nullif(trim(coalesce(_sector, '')), ''),
      CASE WHEN _status = 'cancelled' THEN 'Import TimeTree — Annulé / Lapin' ELSE 'Import TimeTree' END,
      true, auth.uid(), coalesce(_actor_name, 'Admin'), '{}',
      _derived_origin
    ) RETURNING id INTO _booking_id;
  END IF;

  PERFORM set_config('app.timetree_import_actor', '', true);
  INSERT INTO public.booking_accounts(booking_id, amount_cents, charge_mode, commission_percent, rent_cents, performed, parking_cents, updated_by, updated_at)
  VALUES (_booking_id, _effective_amount, 'percentage', 20, 0, _effective_performed, 0, auth.uid(), now())
  ON CONFLICT (booking_id) DO UPDATE SET
    performed = CASE WHEN _status = 'cancelled' THEN false ELSE booking_accounts.performed END,
    amount_cents = CASE WHEN _status = 'cancelled' THEN 0 ELSE booking_accounts.amount_cents END,
    updated_by = auth.uid(), updated_at = now();

  RETURN jsonb_build_object('booking_id', _booking_id, 'booking_created', _booking_created, 'patient_action', CASE WHEN _patient_exists THEN 'updated' ELSE 'created' END);
END
$function$;