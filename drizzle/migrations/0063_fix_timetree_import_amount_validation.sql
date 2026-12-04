DO $do$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.import_timetree_booking(text,text,text,timestamp with time zone,timestamp with time zone,text,text,date,text,text,text,text,integer,boolean,text,text)'::regprocedure)
  INTO definition;
  definition := replace(definition, '_amountCents', '_amount_cents');
  EXECUTE definition;
END
$do$;