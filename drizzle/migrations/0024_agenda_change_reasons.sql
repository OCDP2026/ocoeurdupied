ALTER TABLE public.bookings ADD COLUMN change_reason text;
ALTER TABLE public.booking_history ADD COLUMN change_reason text;
GRANT SELECT (change_reason) ON public.bookings TO authenticated;
CREATE OR REPLACE FUNCTION public.record_booking_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE action_name text; who text; uid uuid; previous_start timestamptz; BEGIN
 IF TG_OP='INSERT' THEN action_name:='création';
 ELSIF NEW.status='cancelled' AND OLD.status IS DISTINCT FROM NEW.status THEN action_name:='annulation';
 ELSIF NEW.reschedule_count IS DISTINCT FROM OLD.reschedule_count THEN action_name:='déplacement';
 ELSIF NEW.status='changing' THEN RETURN NEW;
 ELSIF OLD.status='changing' AND NEW.status='confirmed' THEN action_name:='modification';
 ELSIF NEW.starts_at IS DISTINCT FROM OLD.starts_at OR NEW.ends_at IS DISTINCT FROM OLD.ends_at OR NEW.practitioner IS DISTINCT FROM OLD.practitioner OR NEW.care IS DISTINCT FROM OLD.care OR NEW.notes IS DISTINCT FROM OLD.notes THEN action_name:='modification';
 ELSE RETURN NEW; END IF;
 uid:=auth.uid();
 IF uid IS NOT NULL THEN SELECT m.display_name INTO who FROM public.team_members m WHERE m.user_id=uid AND m.active LIMIT 1; IF who IS NULL AND public.has_role(uid,'admin') THEN who:='Sophie'; END IF;
 ELSE who:=CASE WHEN TG_OP='INSERT' OR OLD.status='changing' THEN NEW.last_actor_name ELSE NULL END; END IF;
 IF TG_OP='UPDATE' THEN previous_start:=coalesce(NEW.change_original_start,OLD.starts_at); END IF;
 INSERT INTO public.booking_history(booking_id,action,actor_id,actor_name,old_start,new_start,old_status,new_status,change_reason) VALUES(NEW.id,action_name,uid,coalesce(who,'Auteur non identifié'),previous_start,NEW.starts_at,CASE WHEN TG_OP='UPDATE' THEN OLD.status ELSE NULL END,NEW.status,NEW.change_reason);
 RETURN NEW; END $$;