
-- Add hourly_rate to profiles
ALTER TABLE public.profiles ADD COLUMN hourly_rate numeric DEFAULT NULL;

-- Add estimated_hours to bookings
ALTER TABLE public.bookings ADD COLUMN estimated_hours numeric DEFAULT NULL;

-- Create shopping_list_items table
CREATE TABLE public.shopping_list_items (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  name text NOT NULL,
  price numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aceito', 'recusado')),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.shopping_list_items ENABLE ROW LEVEL SECURITY;

-- Professional of the booking can do everything
CREATE POLICY "Professional can manage shopping items"
ON public.shopping_list_items
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_id AND b.professional_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_id AND b.professional_id = auth.uid()
  )
);

-- Client of the booking can view items
CREATE POLICY "Client can view shopping items"
ON public.shopping_list_items
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_id AND b.client_id = auth.uid()
  )
);

-- Client can update item status (aceito/recusado)
CREATE POLICY "Client can update shopping item status"
ON public.shopping_list_items
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_id AND b.client_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_id AND b.client_id = auth.uid()
  )
);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.shopping_list_items;
