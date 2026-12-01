ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS change_original_practitioner text;

ALTER TABLE public.booking_history
  ADD COLUMN IF NOT EXISTS old_practitioner text,
  ADD COLUMN IF NOT EXISTS new_practitioner text;

CREATE OR REPLACE FUNCTION public.record_booking_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  action_name text;
  who text;
  uid uuid;
  previous_start timestamptz;
  previous_practitioner text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    action_name := 'création';
  ELSIF NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM NEW.status THEN
    action_name := 'annulation';
  ELSIF NEW.reschedule_count IS DISTINCT FROM OLD.reschedule_count THEN
    action_name := 'déplacement';
  ELSIF NEW.status = 'changing' THEN
    RETURN NEW;
  ELSIF OLD.status = 'changing' AND NEW.status = 'confirmed' THEN
    action_name := 'modification';
  ELSIF NEW.starts_at IS DISTINCT FROM OLD.starts_at
     OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
     OR NEW.practitioner IS DISTINCT FROM OLD.practitioner
     OR NEW.care IS DISTINCT FROM OLD.care
     OR NEW.notes IS DISTINCT FROM OLD.notes THEN
    action_name := 'modification';
  ELSE
    RETURN NEW;
  END IF;

  uid := auth.uid();
  IF uid IS NOT NULL THEN
    SELECT m.display_name INTO who FROM public.team_members m WHERE m.user_id = uid AND m.active LIMIT 1;
    IF who IS NULL AND public.has_role(uid, 'admin') THEN who := 'Sophie'; END IF;
  ELSE
    who := CASE WHEN TG_OP = 'INSERT' OR OLD.status = 'changing' THEN NEW.last_actor_name ELSE NULL END;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    previous_start := coalesce(NEW.change_original_start, OLD.starts_at);
    previous_practitioner := coalesce(NEW.change_original_practitioner, OLD.practitioner);
  END IF;

  INSERT INTO public.booking_history(
    booking_id, action, actor_id, actor_name, old_start, new_start,
    old_status, new_status, change_reason, old_practitioner, new_practitioner
  ) VALUES (
    NEW.id, action_name, uid, coalesce(who, 'Auteur non identifié'),
    previous_start, NEW.starts_at,
    CASE WHEN TG_OP = 'UPDATE' THEN OLD.status ELSE NULL END,
    NEW.status, NEW.change_reason, previous_practitioner, NEW.practitioner
  );
  RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.can_access_booking(_booking_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT public.is_team_member(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.id = _booking_id
        AND (
          EXISTS (
            SELECT 1 FROM public.user_roles r
            WHERE r.user_id = auth.uid()
              AND r.role::text IN ('admin', 'responsable')
          )
          OR EXISTS (
            SELECT 1 FROM public.team_members m
            WHERE m.user_id = auth.uid()
              AND m.active
              AND (
                lower(m.display_name) = lower(b.practitioner)
                OR EXISTS (
                  SELECT 1 FROM public.booking_history bh
                  WHERE bh.booking_id = b.id
                    AND bh.purged_at IS NULL
                    AND (
                      lower(coalesce(bh.old_practitioner, '')) = lower(m.display_name)
                      OR lower(coalesce(bh.new_practitioner, '')) = lower(m.display_name)
                    )
                )
              )
          )
        )
    )
$function$;

CREATE OR REPLACE FUNCTION public.can_access_clinical(_booking_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT public.is_team_member(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1
        FROM public.bookings b
        JOIN public.team_members m
          ON m.user_id = auth.uid()
         AND m.active
        WHERE b.id = _booking_id
          AND (public.has_role(auth.uid(), 'praticienne') OR public.has_role(auth.uid(), 'renfort'))
          AND (
            lower(m.display_name) = lower(b.practitioner)
            OR EXISTS (
              SELECT 1 FROM public.booking_history bh
              WHERE bh.booking_id = b.id
                AND bh.purged_at IS NULL
                AND (
                  lower(coalesce(bh.old_practitioner, '')) = lower(m.display_name)
                  OR lower(coalesce(bh.new_practitioner, '')) = lower(m.display_name)
                )
            )
          )
      )
    )
$function$;

DROP POLICY IF EXISTS "team reads own patients" ON public.team_patients;
CREATE POLICY "team reads own patients"
ON public.team_patients
FOR SELECT
TO authenticated
USING (
  public.is_team_member(auth.uid())
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR (
      (public.has_role(auth.uid(), 'praticienne'::public.app_role) OR public.has_role(auth.uid(), 'renfort'::public.app_role))
      AND (
        EXISTS (
          SELECT 1 FROM public.team_members m
          WHERE m.user_id = auth.uid()
            AND m.active
            AND lower(m.display_name) = lower(team_patients.practitioner)
        )
        OR EXISTS (
          SELECT 1 FROM public.bookings b
          WHERE b.purged_at IS NULL
            AND lower(b.last_name) = lower(team_patients.last_name)
            AND lower(b.first_name) = lower(team_patients.first_name)
            AND public.can_access_booking(b.id)
        )
      )
    )
  )
);