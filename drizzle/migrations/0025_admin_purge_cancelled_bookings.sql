ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS purged_at timestamptz;
CREATE OR REPLACE FUNCTION public.purge_cancelled_booking(_booking_id uuid, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.bookings%ROWTYPE;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Réservé à l''administration'; END IF;
 IF _reason IS NULL OR length(trim(_reason)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Raison requise'; END IF;
 SELECT * INTO b FROM public.bookings WHERE id=_booking_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Rendez-vous introuvable'; END IF;
 IF b.status <> 'cancelled' THEN RAISE EXCEPTION 'Seul un rendez-vous annulé peut être supprimé'; END IF;
 IF b.purged_at IS NOT NULL THEN RAISE EXCEPTION 'Déjà supprimé'; END IF;
 UPDATE public.bookings SET purged_at=now() WHERE id=_booking_id;
 INSERT INTO public.booking_history(booking_id,action,actor_id,actor_name,old_start,new_start,old_status,new_status,change_reason)
 VALUES(b.id,'suppression',auth.uid(),'Administration',b.starts_at,b.starts_at,'cancelled','cancelled',trim(_reason));
 RETURN jsonb_build_object('practitioner',b.practitioner,'starts_at',b.starts_at,'ends_at',b.ends_at,'location',b.location,'last_name',b.last_name,'first_name',b.first_name,'birth_date',b.birth_date,'cancelled_at',b.cancelled_at,'change_reason',b.change_reason);
END $$;
REVOKE ALL ON FUNCTION public.purge_cancelled_booking(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.purge_cancelled_booking(uuid,text) TO authenticated;
COMMENT ON COLUMN public.bookings.purged_at IS 'Set when an admin removes a cancelled booking from the agenda; row, dossier and history are retained.';