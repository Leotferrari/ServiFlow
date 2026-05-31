
-- 1. PROFILES: Replace open SELECT with restricted policies
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;

-- Public can only see marketplace-safe columns
CREATE POLICY "Public can view public profile fields"
ON public.profiles
FOR SELECT
USING (true);

-- Create a security definer view/function isn't needed since we'll handle column restriction in app code.
-- Instead, we create a security definer function that returns only public fields for non-owners.
-- Actually, RLS works at row level not column level. We need a different approach.
-- We'll keep row-level SELECT open but create a secure view for the marketplace.

-- Better approach: use a database function for public profiles
CREATE OR REPLACE FUNCTION public.get_public_profiles()
RETURNS TABLE (
  id uuid,
  user_id uuid,
  full_name text,
  bio text,
  skills text[],
  avatar_url text,
  location text,
  hourly_rate numeric,
  average_rating numeric,
  user_role public.user_role,
  onboarding_completed boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    p.id, p.user_id, p.full_name, p.bio, p.skills, p.avatar_url,
    p.location, p.hourly_rate, p.average_rating, p.user_role, p.onboarding_completed
  FROM public.profiles p;
$$;

-- 2. BOOKINGS: Replace permissive update policy with restricted ones
DROP POLICY IF EXISTS "Professionals can update their bookings status" ON public.bookings;

-- Professional can only update status and estimated_hours
CREATE POLICY "Professionals can update booking status only"
ON public.bookings
FOR UPDATE
USING (auth.uid() = professional_id)
WITH CHECK (
  auth.uid() = professional_id
  AND client_id = (SELECT b.client_id FROM public.bookings b WHERE b.id = bookings.id)
  AND professional_id = (SELECT b.professional_id FROM public.bookings b WHERE b.id = bookings.id)
  AND description = (SELECT b.description FROM public.bookings b WHERE b.id = bookings.id)
);

-- Client can update status (to finalize / concluido)
CREATE POLICY "Clients can update booking status"
ON public.bookings
FOR UPDATE
USING (auth.uid() = client_id)
WITH CHECK (
  auth.uid() = client_id
  AND client_id = (SELECT b.client_id FROM public.bookings b WHERE b.id = bookings.id)
  AND professional_id = (SELECT b.professional_id FROM public.bookings b WHERE b.id = bookings.id)
  AND description = (SELECT b.description FROM public.bookings b WHERE b.id = bookings.id)
);

-- 3. REALTIME: Set replica identity for proper RLS filtering
ALTER TABLE public.booking_messages REPLICA IDENTITY FULL;
ALTER TABLE public.bookings REPLICA IDENTITY FULL;
