CREATE OR REPLACE FUNCTION public.record_booking_comment_history()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE who text;
BEGIN
  IF NEW.access_notes IS NOT DISTINCT FROM OLD.access_notes THEN RETURN NEW; END IF;
  SELECT display_name INTO who FROM public.team_members WHERE user_id = auth.uid() AND active LIMIT 1;
  INSERT INTO public.booking_history(booking_id,action,actor_id,actor_name,old_start,new_start,old_status,new_status,change_reason)
  VALUES(NEW.id,'commentaire',auth.uid(),coalesce(who,'Auteur non identifié'),OLD.starts_at,NEW.starts_at,OLD.status,NEW.status,'Note du rendez-vous enregistrée');
  RETURN NEW;
END $$;
CREATE TRIGGER booking_comment_history_record AFTER UPDATE OF access_notes ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.record_booking_comment_history();