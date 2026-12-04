ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS origin text;

UPDATE public.bookings
SET origin = CASE
  WHEN lower(coalesce(referral, '')) = 'doctoranytime' THEN 'doctoranytime'
  WHEN coalesce(last_actor_name, '') = 'Patient (réservation en ligne)' OR lower(coalesce(referral, '')) = 'site ocoeurdupied.be' THEN 'site'
  ELSE 'internal'
END
WHERE origin IS NULL;

ALTER TABLE public.bookings ALTER COLUMN origin SET DEFAULT 'internal';
ALTER TABLE public.bookings ADD CONSTRAINT bookings_origin_valid CHECK (origin IN ('doctoranytime', 'site', 'internal')) NOT VALID;
COMMENT ON COLUMN public.bookings.origin IS 'Provenance du rendez-vous : doctoranytime (D), site (S) ou internal (I).';

CREATE OR REPLACE FUNCTION public.normalized_patient_name(_last text, _first text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  WITH source AS (
    SELECT regexp_split_to_table(
      regexp_replace(
        translate(lower(coalesce(_last, '') || ' ' || coalesce(_first, '')), 'àâäáçéèêëíìîïóòôöúùûüýÿñ', 'aaaaaceeeeiiiioooouuuuyyn'),
        '[^a-z]+', ' ', 'g'
      ), '\s+') AS token
  ), cleaned AS (
    SELECT token FROM source
    WHERE token <> '' AND token NOT IN ('ok', 'med', 'dr', 'mr', 'mme', 'mad', 'p', 'ch', 'h')
  )
  SELECT coalesce(string_agg(token, ' ' ORDER BY token), '') FROM cleaned
$$;

CREATE OR REPLACE FUNCTION public.patient_identity_key(_last text, _first text, _birth text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT public.normalized_patient_name(_last, _first) || '|' ||
    CASE WHEN coalesce(_birth, '') IN ('', '1900-01-01', '01/01/1900', '01.01.00') THEN '' ELSE _birth END
$$;

CREATE OR REPLACE FUNCTION public.find_existing_patient(_last text, _first text, _birth text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.is_team_member(auth.uid()) THEN RAISE EXCEPTION 'Accès réservé à l’équipe.'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('kind','patient','id',CASE WHEN p.created_by=auth.uid() OR public.has_role(auth.uid(),'admin') THEN p.id ELSE NULL END)), '[]'::jsonb)
  INTO result
  FROM public.team_patients p
  WHERE public.normalized_patient_name(p.last_name,p.first_name)=public.normalized_patient_name(_last,_first)
    AND (coalesce(nullif(p.record->>'naissance', '1900-01-01'), '') = '' OR coalesce(nullif(_birth, '1900-01-01'), '') = '' OR p.record->>'naissance' = _birth);
  SELECT result || coalesce(jsonb_agg(jsonb_build_object('kind','booking','id',CASE WHEN public.can_access_clinical(b.id) THEN b.id ELSE NULL END)), '[]'::jsonb)
  INTO result
  FROM (
    SELECT DISTINCT ON (practitioner) id,practitioner
    FROM public.bookings
    WHERE purged_at IS NULL
      AND public.normalized_patient_name(last_name,first_name)=public.normalized_patient_name(_last,_first)
      AND (birth_date = date '1900-01-01' OR coalesce(nullif(_birth, '1900-01-01'), '') = '' OR birth_date::text = _birth)
    ORDER BY practitioner,starts_at DESC
  ) b;
  RETURN result;
END
$$;

CREATE OR REPLACE FUNCTION public.prevent_duplicate_team_patient()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE k text;
BEGIN
  k=public.normalized_patient_name(NEW.last_name,NEW.first_name);
  IF TG_OP='UPDATE'
    AND k=public.normalized_patient_name(OLD.last_name,OLD.first_name)
    AND coalesce(nullif(NEW.record->>'naissance', '1900-01-01'), '')=coalesce(nullif(OLD.record->>'naissance', '1900-01-01'), '') THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(k,0));
  IF EXISTS(
    SELECT 1 FROM public.team_patients p
    WHERE p.id<>NEW.id
      AND public.normalized_patient_name(p.last_name,p.first_name)=k
      AND (coalesce(nullif(p.record->>'naissance', '1900-01-01'), '') = '' OR coalesce(nullif(NEW.record->'naissance', '1900-01-01'), '') = '' OR p.record->>'naissance'=NEW.record->>'naissance')
  ) OR (
    TG_OP='INSERT' AND EXISTS(
      SELECT 1 FROM public.bookings b
      WHERE b.purged_at IS NULL
        AND public.normalized_patient_name(b.last_name,b.first_name)=k
        AND (b.birth_date=date '1900-01-01' OR coalesce(nullif(NEW.record->>'naissance', '1900-01-01'), '') = '' OR b.birth_date::text=NEW.record->>'naissance')
    )
  ) THEN RAISE EXCEPTION 'PATIENT_EXISTS' USING ERRCODE='23505'; END IF;
  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION public.append_unique_note(_existing text, _addition text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN length(trim(coalesce(_addition, ''))) = 0 THEN coalesce(_existing, '')
    WHEN length(trim(coalesce(_existing, ''))) = 0 THEN trim(_addition)
    WHEN position(trim(_addition) IN _existing) > 0 THEN _existing
    ELSE _existing || E'\n' || trim(_addition)
  END
$$;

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
  _performed boolean DEFAULT true,
  _phone text DEFAULT '',
  _email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
  _clean_phone text;
  _clean_email text;
  _effective_birth date;
  _effective_performed boolean;
  _effective_amount integer;
  _incoming_raw boolean;
  _existing_raw boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Import TimeTree réservé à l’administration.' USING ERRCODE = '42501';
  END IF;
  IF _practitioner NOT IN ('Peggy', 'Lucie', 'Sophie', 'À vérifier') THEN RAISE EXCEPTION 'Praticienne invalide.'; END IF;
  IF _status NOT IN ('confirmed', 'cancelled') THEN RAISE EXCEPTION 'Statut invalide.'; END IF;
  IF _location NOT IN ('cabinet', 'domicile') THEN RAISE EXCEPTION 'Lieu invalide.'; END IF;
  IF _starts_at IS NULL OR _ends_at IS NULL OR _ends_at <= _starts_at THEN RAISE EXCEPTION 'Date et heure invalides.'; END IF;
  IF _amount_cents < 0 OR _amountCents > 10000000 THEN RAISE EXCEPTION 'Montant invalide.'; END IF;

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
      origin = coalesce(_existing.origin, CASE WHEN _referral = 'Doctoranytime' THEN 'doctoranytime' ELSE 'internal' END),
      last_actor_id = auth.uid(),
      last_actor_name = coalesce(_actor_name, 'Admin')
    WHERE id = _booking_id;
  ELSE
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
      CASE WHEN _referral = 'Doctoranytime' THEN 'doctoranytime' ELSE 'internal' END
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

REVOKE ALL ON FUNCTION public.import_timetree_booking(text,text,text,timestamp with time zone,timestamp with time zone,text,text,date,text,text,text,text,integer,boolean,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_timetree_booking(text,text,text,timestamp with time zone,timestamp with time zone,text,text,date,text,text,text,text,integer,boolean,text,text) TO authenticated, service_role;