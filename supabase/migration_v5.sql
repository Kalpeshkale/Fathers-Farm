-- ============================================================================
-- Migration v5: mobile-number login (mobile + 6-digit PIN, no SMS)
-- Run once in the Supabase SQL Editor. Safe to run more than once.
-- Run migration_v4.sql first if you have not run it yet.
--
-- Also required in the Supabase Dashboard:
--   Authentication -> Sign In / Providers -> User Signups -> turn OFF "Confirm email"
-- Mobile login uses a synthetic internal email, so email confirmation
-- can never complete and sign-up would get stuck without it.
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';

-- Update the sign-up trigger to also store the mobile number.
CREATE OR REPLACE FUNCTION public.handle_new_farmer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, village, phone, preferred_lang)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'village', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    CASE
      WHEN NEW.raw_user_meta_data ->> 'preferred_lang' = 'en' THEN 'en'
      ELSE 'mr'
    END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_farmer();

-- Backfill phone numbers for profiles created before this migration.
UPDATE public.profiles p
SET phone = COALESCE(u.raw_user_meta_data ->> 'phone', '')
FROM auth.users u
WHERE p.id = u.id
  AND (p.phone IS NULL OR p.phone = '')
  AND COALESCE(u.raw_user_meta_data ->> 'phone', '') <> '';
