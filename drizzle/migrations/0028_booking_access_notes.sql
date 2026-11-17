ALTER TABLE public.bookings ADD COLUMN access_notes text;
COMMENT ON COLUMN public.bookings.access_notes IS 'Précisions logistiques d''accès au domicile (stationnement, étage, digicode) encodées par l''équipe.';
GRANT SELECT (access_notes), INSERT (access_notes), UPDATE (access_notes) ON public.bookings TO authenticated;