CREATE OR REPLACE FUNCTION public.validate_team_patient_address()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$ BEGIN
IF auth.uid() IS NULL AND coalesce(NEW.record->>'ficheACompleter','')='true' THEN RETURN NEW; END IF;
IF coalesce(NEW.record->>'adresse','') !~* '(^|[[:space:]])[0-9]+[a-z]?([[:space:]]*[-/][[:space:]]*[0-9]+[a-z]?)?([[:space:]]+(boîte|boite|bus|bte)[[:space:]]*[a-z0-9]+)?[[:space:]]*$' THEN RAISE EXCEPTION 'Veuillez entrer le numéro de la rue.'; END IF;
IF coalesce(NEW.record->>'adresse','') !~ '[[:alpha:]]' OR coalesce(NEW.record->>'cp','') !~ '^[1-9][0-9]{3}$' OR length(trim(coalesce(NEW.record->>'commune',''))) < 2 THEN RAISE EXCEPTION 'L’adresse est incomplète : renseignez la rue, le numéro, le code postal et la commune.'; END IF;
RETURN NEW; END $function$;