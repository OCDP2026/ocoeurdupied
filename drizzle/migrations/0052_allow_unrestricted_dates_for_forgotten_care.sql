DO $migration$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.create_completed_care(text,text,timestamptz,timestamptz,text,text,date,text,text,text,text,integer,text)'::regprocedure) INTO definition;
 definition := replace(definition, 'IF _starts_at >= now() OR _starts_at < ''2025-01-01T00:00:00Z''::timestamptz OR _ends_at <= _starts_at THEN', 'IF _starts_at IS NULL OR _ends_at IS NULL OR _ends_at <= _starts_at THEN');
 definition := replace(definition, 'Choisissez une date et une heure passées, depuis le 01.01.2025.', 'Choisissez une date et une heure valides.');
 definition := replace(definition, 'IF EXISTS(' || chr(10) || '    SELECT 1 FROM public.bookings b', 'PERFORM pg_advisory_xact_lock(749315);' || chr(10) || '  IF EXISTS(' || chr(10) || '    SELECT 1 FROM public.bookings b');
 definition := replace(definition, '_booking_id, _amount_cents, ''percentage'', 20, 0, true, 0, _payment_method, auth.uid()', '_booking_id, _amount_cents, ''percentage'', 20, 0, (_starts_at <= now()), 0, _payment_method, auth.uid()');
 definition := replace(definition, 'RETURN _booking_id;', 'PERFORM set_config(''app.completed_care_actor'', '''', true); RETURN _booking_id;');
 EXECUTE definition;
 SELECT pg_get_functiondef('public.check_booking_availability()'::regprocedure) INTO definition;
 definition := replace(definition, 'AND NEW.starts_at < now()' || chr(10), 'AND public.is_team_member(auth.uid())' || chr(10));
 definition := replace(definition, 'IF (NEW.ends_at AT TIME ZONE ''Europe/Brussels'')::date <> day THEN', 'IF NOT NEW.admin_override AND (NEW.ends_at AT TIME ZONE ''Europe/Brussels'')::date <> day THEN');
 EXECUTE definition;
END $migration$;