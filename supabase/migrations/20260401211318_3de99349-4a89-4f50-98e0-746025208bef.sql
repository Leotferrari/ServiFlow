-- Add new values to the booking_status enum
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'proposto';
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'em_andamento';
