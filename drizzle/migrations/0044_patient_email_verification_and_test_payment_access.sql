CREATE TABLE public.patient_email_verifications (
 token_hash text PRIMARY KEY,
 email text NOT NULL,
 expires_at timestamptz NOT NULL,
 consumed_at timestamptz
);
GRANT ALL ON public.patient_email_verifications TO service_role;
ALTER TABLE public.patient_email_verifications ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.test_payment_access (
 checkout_session_id text PRIMARY KEY,
 token_hash text NOT NULL,
 expires_at timestamptz NOT NULL
);
GRANT ALL ON public.test_payment_access TO service_role;
ALTER TABLE public.test_payment_access ENABLE ROW LEVEL SECURITY;