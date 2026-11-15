ALTER TABLE public.booking_accounts DROP CONSTRAINT booking_accounts_payment_method_check;
ALTER TABLE public.booking_accounts ADD CONSTRAINT booking_accounts_payment_method_check CHECK(payment_method IN ('cash','payconiq','transfer','invoice'));
CREATE OR REPLACE FUNCTION public.prepare_patient_document(_booking_id uuid,_kind text,_amount integer,_parking integer,_method text,_issuer jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE b public.bookings; d public.patient_documents; p jsonb; recipient jsonb; BEGIN
IF NOT public.can_access_booking(_booking_id) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
SELECT * INTO b FROM public.bookings WHERE id=_booking_id FOR UPDATE;
IF b.status<>'confirmed' OR _amount<0 OR _amount>10000000 OR _parking<0 OR _parking>10000000 OR _method NOT IN ('cash','payconiq','transfer','invoice') OR _kind NOT IN ('invoice','receipt') OR (_method='invoice' AND _kind<>'invoice') THEN RAISE EXCEPTION 'Encaissement non valide'; END IF;
SELECT * INTO d FROM public.patient_documents WHERE booking_id=_booking_id AND kind=_kind;
IF FOUND THEN RETURN to_jsonb(d); END IF;
IF length(trim(coalesce(_issuer->>'name','')))=0 THEN RAISE EXCEPTION 'Émettrice obligatoire'; END IF;
SELECT dossier INTO p FROM public.booking_anamneses WHERE booking_id=_booking_id;
IF coalesce((p->'responsable'->>'destinatairePrincipal')::boolean,false) THEN
IF NOT public.can_access_clinical(_booking_id) THEN RAISE EXCEPTION 'Accès aux coordonnées du tiers refusé'; END IF;
recipient:=p->'responsable'; ELSE recipient:=jsonb_build_object('nom',b.last_name,'prenom',b.first_name,'tel',b.phone,'email',b.email); END IF;
INSERT INTO public.booking_accounts(booking_id,amount_cents,parking_cents,payment_method,performed,updated_by) VALUES(_booking_id,_amount,_parking,_method,true,auth.uid()) ON CONFLICT(booking_id) DO UPDATE SET amount_cents=_amount,parking_cents=_parking,payment_method=_method,performed=true,updated_by=auth.uid(),updated_at=now();
INSERT INTO public.patient_documents(booking_id,number,kind,snapshot) VALUES(_booking_id,(CASE WHEN _kind='invoice' THEN 'F-' ELSE 'R-' END)||to_char(now(),'YYYY')||'-'||lpad(nextval('public.patient_document_number')::text,6,'0'),_kind,jsonb_build_object('issuer',_issuer,'patient',jsonb_build_object('nom',b.last_name,'prenom',b.first_name,'adresse',b.address),'recipient',recipient,'practitioner',b.practitioner,'date',b.starts_at,'location',b.location,'amount_cents',_amount,'parking_cents',_parking,'payment_method',_method,'service','Soin de pédicure médicale')) RETURNING * INTO d;
INSERT INTO public.booking_history(booking_id,action,actor_id,actor_name) SELECT _booking_id,CASE WHEN _kind='invoice' THEN 'facture créée' ELSE 'reçu créé' END,auth.uid(),display_name FROM public.team_members WHERE user_id=auth.uid() AND active LIMIT 1;
RETURN to_jsonb(d); END $$;
REVOKE ALL ON FUNCTION public.prepare_patient_document(uuid,text,integer,integer,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.prepare_patient_document(uuid,text,integer,integer,text,jsonb) TO authenticated;