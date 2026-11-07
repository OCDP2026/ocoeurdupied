ALTER TABLE public.bookings ADD COLUMN status text NOT NULL DEFAULT 'confirmed', ADD COLUMN management_token_hash text, ADD COLUMN cancelled_at timestamptz, ADD COLUMN cancellation_fee_cents integer NOT NULL DEFAULT 0, ADD COLUMN medical_deadline timestamptz, ADD COLUMN deposit_paid_cents integer NOT NULL DEFAULT 0, ADD COLUMN checkout_session_id text, ADD COLUMN payment_environment text, ADD COLUMN terms_accepted_at timestamptz, ADD COLUMN operation_id uuid;
CREATE UNIQUE INDEX bookings_management_token_idx ON public.bookings(management_token_hash) WHERE management_token_hash IS NOT NULL;
ALTER TABLE public.bookings DROP CONSTRAINT bookings_no_overlap;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_no_overlap EXCLUDE USING gist (practitioner WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (status <> 'cancelled');
CREATE TABLE public.ai_service_state (id text PRIMARY KEY, blocked boolean NOT NULL DEFAULT false, status integer, message text, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.ai_service_state TO service_role;
ALTER TABLE public.ai_service_state ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.ai_service_state IS 'Server-only durable provider access state; contains no conversations.';