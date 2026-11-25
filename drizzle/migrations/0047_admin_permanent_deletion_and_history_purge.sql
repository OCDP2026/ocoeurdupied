ALTER TABLE public.booking_history
  ADD COLUMN IF NOT EXISTS purged_at timestamptz;

CREATE OR REPLACE FUNCTION public.purge_booking_admin(_booking_id uuid, _reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  b public.bookings%ROWTYPE;
  clean_reason text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Suppression réservée à l''administration';
  END IF;
  clean_reason := trim(coalesce(_reason, ''));
  IF length(clean_reason) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Raison requise';
  END IF;

  SELECT * INTO b FROM public.bookings WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rendez-vous introuvable';
  END IF;
  IF b.purged_at IS NOT NULL THEN
    RAISE EXCEPTION 'Déjà supprimé';
  END IF;

  UPDATE public.bookings
  SET status = 'cancelled',
      cancelled_at = coalesce(cancelled_at, now()),
      purged_at = now(),
      change_reason = clean_reason
  WHERE id = _booking_id;

  UPDATE public.booking_history
  SET purged_at = now()
  WHERE booking_id = _booking_id AND purged_at IS NULL;

  INSERT INTO public.booking_history(
    booking_id, action, actor_id, actor_name,
    old_start, new_start, old_status, new_status, change_reason, purged_at
  )
  VALUES (
    b.id, 'suppression', auth.uid(), 'Administration',
    b.starts_at, b.starts_at, b.status, 'cancelled', clean_reason, now()
  );

  RETURN jsonb_build_object(
    'id', b.id,
    'practitioner', b.practitioner,
    'starts_at', b.starts_at,
    'ends_at', b.ends_at,
    'location', b.location,
    'first_name', b.first_name,
    'last_name', b.last_name,
    'birth_date', b.birth_date,
    'phone', b.phone,
    'email', b.email,
    'address', b.address,
    'previous_status', b.status,
    'cancelled_at', b.cancelled_at,
    'change_reason', b.change_reason,
    'calendar_event_id', b.calendar_event_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.purge_booking_history_admin(_history_id uuid, _reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  h public.booking_history%ROWTYPE;
  b public.bookings%ROWTYPE;
  clean_reason text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Suppression réservée à l''administration';
  END IF;
  clean_reason := trim(coalesce(_reason, ''));
  IF length(clean_reason) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Raison requise';
  END IF;

  SELECT * INTO h FROM public.booking_history WHERE id = _history_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Entrée introuvable';
  END IF;
  IF h.purged_at IS NOT NULL THEN
    RAISE EXCEPTION 'Déjà supprimée';
  END IF;

  SELECT * INTO b FROM public.bookings WHERE id = h.booking_id;

  UPDATE public.booking_history
  SET purged_at = now()
  WHERE id = _history_id;

  INSERT INTO public.dossier_audit(booking_id, actor_id, actor_name, action)
  VALUES (h.booking_id, auth.uid(), 'Administration', 'suppression définitive carte déplacée · ' || clean_reason);

  RETURN jsonb_build_object(
    'history_id', h.id,
    'booking_id', h.booking_id,
    'old_start', h.old_start,
    'new_start', h.new_start,
    'practitioner', coalesce(b.practitioner, ''),
    'first_name', coalesce(b.first_name, ''),
    'last_name', coalesce(b.last_name, ''),
    'birth_date', coalesce(b.birth_date::text, ''),
    'location', coalesce(b.location, '')
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.purge_patient_dossier_admin(_patient_id uuid, _booking_id uuid, _reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  clean_reason text;
  target_last text;
  target_first text;
  target_birth text;
  target_practitioner text;
  p_row public.team_patients%ROWTYPE;
  b_row public.bookings%ROWTYPE;
  standalone_json jsonb := '[]'::jsonb;
  bookings_json jsonb := '[]'::jsonb;
  dossiers_json jsonb := '[]'::jsonb;
  patient_ids uuid[] := '{}'::uuid[];
  booking_ids uuid[] := '{}'::uuid[];
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Suppression réservée à l''administration';
  END IF;
  clean_reason := trim(coalesce(_reason, ''));
  IF length(clean_reason) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Raison requise';
  END IF;
  IF _patient_id IS NULL AND _booking_id IS NULL THEN
    RAISE EXCEPTION 'Fiche ou rendez-vous requis';
  END IF;

  IF _patient_id IS NOT NULL THEN
    SELECT * INTO p_row FROM public.team_patients WHERE id = _patient_id FOR UPDATE;
    IF FOUND THEN
      target_last := trim(p_row.last_name);
      target_first := trim(p_row.first_name);
      target_birth := trim(coalesce(p_row.record->>'naissance', ''));
      target_practitioner := p_row.practitioner;
    END IF;
  END IF;

  IF _booking_id IS NOT NULL THEN
    SELECT * INTO b_row FROM public.bookings WHERE id = _booking_id FOR UPDATE;
    IF FOUND THEN
      target_last := coalesce(nullif(target_last, ''), trim(b_row.last_name));
      target_first := coalesce(nullif(target_first, ''), trim(b_row.first_name));
      target_birth := coalesce(nullif(target_birth, ''), b_row.birth_date::text);
      target_practitioner := coalesce(target_practitioner, b_row.practitioner);
    END IF;
  END IF;

  IF coalesce(target_last, '') = '' AND coalesce(target_first, '') = '' THEN
    RAISE EXCEPTION 'Dossier patient introuvable';
  END IF;

  SELECT
    coalesce(array_agg(tp.id), '{}'::uuid[]),
    coalesce(jsonb_agg(jsonb_build_object(
      'id', tp.id,
      'last_name', tp.last_name,
      'first_name', tp.first_name,
      'practitioner', tp.practitioner,
      'updated_at', tp.updated_at,
      'record', tp.record
    )), '[]'::jsonb)
  INTO patient_ids, standalone_json
  FROM public.team_patients tp
  WHERE tp.id = _patient_id
     OR (
       lower(trim(tp.last_name)) = lower(trim(target_last))
       AND lower(trim(tp.first_name)) = lower(trim(target_first))
       AND (
         coalesce(target_birth, '') = ''
         OR trim(coalesce(tp.record->>'naissance', '')) = target_birth
       )
     );

  SELECT
    coalesce(array_agg(bk.id), '{}'::uuid[]),
    coalesce(jsonb_agg(jsonb_build_object(
      'id', bk.id,
      'starts_at', bk.starts_at,
      'ends_at', bk.ends_at,
      'practitioner', bk.practitioner,
      'location', bk.location,
      'status', bk.status,
      'phone', bk.phone,
      'email', bk.email,
      'address', bk.address,
      'calendar_event_id', bk.calendar_event_id
    )), '[]'::jsonb)
  INTO booking_ids, bookings_json
  FROM public.bookings bk
  WHERE bk.purged_at IS NULL
    AND (
      bk.id = _booking_id
      OR (
        lower(trim(bk.last_name)) = lower(trim(target_last))
        AND lower(trim(bk.first_name)) = lower(trim(target_first))
        AND (
          coalesce(target_birth, '') = ''
          OR bk.birth_date::text = target_birth
        )
      )
    );

  IF cardinality(booking_ids) > 0 THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'booking_id', ba.booking_id,
      'version', ba.version,
      'updated_at', ba.updated_at,
      'dossier', ba.dossier
    )), '[]'::jsonb)
    INTO dossiers_json
    FROM public.booking_anamneses ba
    WHERE ba.booking_id = ANY(booking_ids);

    UPDATE public.bookings
    SET status = 'cancelled',
        cancelled_at = coalesce(cancelled_at, now()),
        purged_at = now(),
        change_reason = clean_reason
    WHERE id = ANY(booking_ids);

    UPDATE public.booking_history
    SET purged_at = now()
    WHERE booking_id = ANY(booking_ids) AND purged_at IS NULL;

    INSERT INTO public.booking_history(
      booking_id, action, actor_id, actor_name,
      old_start, new_start, old_status, new_status, change_reason, purged_at
    )
    SELECT
      bk.id, 'suppression', auth.uid(), 'Administration',
      bk.starts_at, bk.starts_at, bk.status, 'cancelled', clean_reason, now()
    FROM public.bookings bk
    WHERE bk.id = ANY(booking_ids);
  END IF;

  IF cardinality(patient_ids) > 0 THEN
    DELETE FROM public.team_patient_revisions WHERE patient_id = ANY(patient_ids);
    DELETE FROM public.team_patients WHERE id = ANY(patient_ids);
  END IF;

  INSERT INTO public.dossier_audit(booking_id, actor_id, actor_name, action)
  VALUES (
    coalesce(_booking_id, booking_ids[1]),
    auth.uid(),
    'Administration',
    'suppression définitive dossier patient · ' || target_last || ' ' || target_first || ' · ' || clean_reason
  );

  RETURN jsonb_build_object(
    'identity', jsonb_build_object(
      'last_name', target_last,
      'first_name', target_first,
      'birth_date', coalesce(target_birth, ''),
      'practitioner', coalesce(target_practitioner, '')
    ),
    'standalone_records', standalone_json,
    'bookings', bookings_json,
    'dossiers', dossiers_json
  );
END;
$$;

REVOKE ALL ON FUNCTION public.purge_booking_admin(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_booking_admin(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.purge_booking_history_admin(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_booking_history_admin(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.purge_patient_dossier_admin(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_patient_dossier_admin(uuid, uuid, text) TO authenticated;
