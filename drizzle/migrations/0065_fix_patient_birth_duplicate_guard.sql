DO $do$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.prevent_duplicate_team_patient()'::regprocedure) INTO definition;
  definition := replace(definition, 'NEW.record->''naissance''', 'NEW.record->>''naissance''');
  EXECUTE definition;
END
$do$;