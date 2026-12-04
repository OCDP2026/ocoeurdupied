ALTER TABLE public.booking_accounts
  ADD COLUMN IF NOT EXISTS collected_by_sophie boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.booking_accounts.collected_by_sophie IS
  'True when the patient paid Sophie/OCDP directly for a practitioner care, making Part OCDP -80% (cabinet share minus amount) while practitioner net stays 80%.';

CREATE OR REPLACE FUNCTION public.record_account_history()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE who text; BEGIN
 IF TG_OP='UPDATE' AND NEW.amount_cents=OLD.amount_cents AND NEW.charge_mode=OLD.charge_mode AND NEW.commission_percent=OLD.commission_percent AND NEW.rent_cents=OLD.rent_cents AND NEW.performed=OLD.performed AND NEW.collected_by_sophie=OLD.collected_by_sophie THEN RETURN NEW; END IF;
 SELECT m.display_name INTO who FROM public.team_members m JOIN auth.users u ON lower(u.email)=m.email WHERE u.id=auth.uid() AND m.active;
 IF who IS NULL AND public.has_role(auth.uid(),'admin') THEN who:='Sophie'; END IF;
 INSERT INTO public.booking_history(booking_id,action,actor_id,actor_name) VALUES(NEW.booking_id,'prestations / comptabilité',auth.uid(),coalesce(who,'Équipe authentifiée'));
 RETURN NEW; END $function$;