CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_no_overlap EXCLUDE USING gist (practitioner WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&);
