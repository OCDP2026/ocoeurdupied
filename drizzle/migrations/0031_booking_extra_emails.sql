ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS extra_emails text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.bookings ADD CONSTRAINT bookings_extra_emails_limit CHECK (cardinality(extra_emails) <= 5);
GRANT SELECT (extra_emails), INSERT (extra_emails), UPDATE (extra_emails) ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;