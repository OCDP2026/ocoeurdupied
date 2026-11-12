CREATE OR REPLACE FUNCTION public.can_access_booking(_booking_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_team_member(auth.uid()) AND EXISTS (SELECT 1 FROM public.bookings b WHERE b.id=_booking_id AND (public.has_role(auth.uid(),'admin') OR EXISTS (SELECT 1 FROM public.team_members m JOIN auth.users u ON lower(u.email)=m.email WHERE u.id=auth.uid() AND m.active AND lower(m.display_name)=lower(b.practitioner)))) $$;
GRANT EXECUTE ON FUNCTION public.can_access_booking(uuid) TO authenticated;
ALTER TABLE public.bookings ADD COLUMN last_actor_name text, ADD COLUMN last_actor_id uuid;
CREATE TABLE public.booking_history (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid NOT NULL REFERENCES public.bookings(id), action text NOT NULL, actor_id uuid, actor_name text NOT NULL, old_start timestamptz, new_start timestamptz, old_status text, new_status text, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.booking_history TO authenticated;
GRANT ALL ON public.booking_history TO service_role;
ALTER TABLE public.booking_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assigned team reads history" ON public.booking_history FOR SELECT TO authenticated USING (public.can_access_booking(booking_id));
CREATE INDEX booking_history_booking ON public.booking_history(booking_id,created_at);
CREATE OR REPLACE FUNCTION public.record_booking_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE action_name text; who text; uid uuid;
BEGIN
 IF TG_OP='INSERT' THEN action_name:='création';
 ELSIF NEW.status='cancelled' AND OLD.status IS DISTINCT FROM NEW.status THEN action_name:='annulation';
 ELSIF NEW.reschedule_count IS DISTINCT FROM OLD.reschedule_count THEN action_name:='déplacement';
 ELSIF NEW.status='changing' OR OLD.status='changing' THEN RETURN NEW;
 ELSIF NEW.starts_at IS DISTINCT FROM OLD.starts_at OR NEW.ends_at IS DISTINCT FROM OLD.ends_at OR NEW.practitioner IS DISTINCT FROM OLD.practitioner OR NEW.care IS DISTINCT FROM OLD.care OR NEW.notes IS DISTINCT FROM OLD.notes THEN action_name:='modification';
 ELSE RETURN NEW; END IF;
 uid:=auth.uid();
 IF uid IS NOT NULL THEN
  SELECT m.display_name INTO who FROM public.team_members m JOIN auth.users u ON lower(u.email)=m.email WHERE u.id=uid AND m.active;
  IF who IS NULL AND public.has_role(uid,'admin') THEN who:='Sophie'; END IF;
 ELSE who:=NEW.last_actor_name; END IF;
 INSERT INTO public.booking_history(booking_id,action,actor_id,actor_name,old_start,new_start,old_status,new_status) VALUES (NEW.id,action_name,uid,coalesce(who,'Auteur non identifié'),CASE WHEN TG_OP='UPDATE' THEN OLD.starts_at ELSE NULL END,NEW.starts_at,CASE WHEN TG_OP='UPDATE' THEN OLD.status ELSE NULL END,NEW.status);
 RETURN NEW;
END $$;
CREATE TRIGGER booking_history_record AFTER INSERT OR UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.record_booking_history();
CREATE POLICY "assigned practitioners read bookings" ON public.bookings FOR SELECT TO authenticated USING (public.can_access_booking(id));
CREATE TABLE public.booking_accounts (booking_id uuid PRIMARY KEY REFERENCES public.bookings(id), amount_cents integer NOT NULL CHECK(amount_cents>=0), charge_mode text NOT NULL DEFAULT 'percentage' CHECK(charge_mode IN ('percentage','fixed')), commission_percent numeric(5,2) NOT NULL DEFAULT 20 CHECK(commission_percent>=0 AND commission_percent<=100), rent_cents integer NOT NULL DEFAULT 0 CHECK(rent_cents>=0), performed boolean NOT NULL DEFAULT false, updated_by uuid NOT NULL DEFAULT auth.uid(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.booking_accounts TO authenticated;
GRANT ALL ON public.booking_accounts TO service_role;
ALTER TABLE public.booking_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assigned team reads accounts" ON public.booking_accounts FOR SELECT TO authenticated USING(public.can_access_booking(booking_id));
CREATE POLICY "assigned team inserts accounts" ON public.booking_accounts FOR INSERT TO authenticated WITH CHECK(public.can_access_booking(booking_id) AND updated_by=auth.uid());
CREATE POLICY "assigned team updates accounts" ON public.booking_accounts FOR UPDATE TO authenticated USING(public.can_access_booking(booking_id)) WITH CHECK(public.can_access_booking(booking_id) AND updated_by=auth.uid());
CREATE OR REPLACE FUNCTION public.record_account_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE who text; BEGIN
 IF TG_OP='UPDATE' AND NEW.amount_cents=OLD.amount_cents AND NEW.charge_mode=OLD.charge_mode AND NEW.commission_percent=OLD.commission_percent AND NEW.rent_cents=OLD.rent_cents AND NEW.performed=OLD.performed THEN RETURN NEW; END IF;
 SELECT m.display_name INTO who FROM public.team_members m JOIN auth.users u ON lower(u.email)=m.email WHERE u.id=auth.uid() AND m.active;
 IF who IS NULL AND public.has_role(auth.uid(),'admin') THEN who:='Sophie'; END IF;
 INSERT INTO public.booking_history(booking_id,action,actor_id,actor_name) VALUES(NEW.booking_id,'prestations / comptabilité',auth.uid(),coalesce(who,'Équipe authentifiée'));
 RETURN NEW; END $$;
CREATE TRIGGER booking_accounts_history AFTER INSERT OR UPDATE ON public.booking_accounts FOR EACH ROW EXECUTE FUNCTION public.record_account_history();