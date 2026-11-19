DO $migration$
DECLARE definition text;
BEGIN
SELECT pg_get_functiondef('public.check_booking_availability()'::regprocedure) INTO definition;
definition := replace(definition, 'w.kind=''indisponible'' AND (w.exception_date', 'w.kind=''indisponible'' AND (cardinality(w.sectors)=0 OR (NEW.location=''domicile'' AND (NEW.sector IS NULL OR NEW.sector=ANY(w.sectors)))) AND (w.exception_date');
definition := replace(definition, 'e.member_id=m.id AND e.active AND e.exception_date=day', 'e.member_id=m.id AND e.active AND e.kind<>''indisponible'' AND e.exception_date=day');
EXECUTE definition;
SELECT pg_get_functiondef('public.enforce_home_priority()'::regprocedure) INTO definition;
definition := replace(definition, 'e.member_id=m.id AND e.active AND e.exception_date=day', 'e.member_id=m.id AND e.active AND e.kind<>''indisponible'' AND e.exception_date=day');
EXECUTE definition;
SELECT pg_get_functiondef('public.protect_availability_change()'::regprocedure) INTO definition;
definition := replace(definition, 'NEW.kind=''indisponible'' AND ((', 'NEW.kind=''indisponible'' AND (cardinality(NEW.sectors)=0 OR (b.location=''domicile'' AND (b.sector IS NULL OR b.sector=ANY(NEW.sectors)))) AND ((');
EXECUTE definition;
END $migration$;