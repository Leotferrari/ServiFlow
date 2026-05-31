ALTER TABLE public.bookings
ADD COLUMN IF NOT EXISTS provider_lat double precision,
ADD COLUMN IF NOT EXISTS provider_lng double precision,
ADD COLUMN IF NOT EXISTS provider_location_updated_at timestamp with time zone;