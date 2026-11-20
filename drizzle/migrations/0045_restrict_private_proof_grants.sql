REVOKE ALL ON public.patient_email_verifications FROM anon, authenticated;
REVOKE ALL ON public.test_payment_access FROM anon, authenticated;
GRANT ALL ON public.patient_email_verifications TO service_role;
GRANT ALL ON public.test_payment_access TO service_role;