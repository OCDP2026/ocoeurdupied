CREATE INDEX IF NOT EXISTS booking_history_created_at_desc_idx
  ON public.booking_history (created_at DESC);

CREATE INDEX IF NOT EXISTS booking_history_old_start_idx
  ON public.booking_history (old_start)
  WHERE purged_at IS NULL;

CREATE INDEX IF NOT EXISTS bookings_starts_at_idx
  ON public.bookings (starts_at)
  WHERE purged_at IS NULL;