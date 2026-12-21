-- ============================================================================
-- Migration v4: farmer profile creation on sign-up
-- Run this once in the Supabase SQL Editor (Dashboard -> SQL Editor -> Run).
-- Safe to run more than once.
--
-- Why: the app creates a Supabase Auth user on sign-up, but nothing created
-- the matching public.profiles row. This trigger creates it automatically
-- from the sign-up metadata (full_name, village, preferred_lang), and the
-- backfill below creates profiles for farmers who already signed up.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_farmer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, village, preferred_lang)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'village', ''),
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

-- Backfill profiles for existing auth users who do not have one yet.
INSERT INTO public.profiles (id, full_name, village, preferred_lang)
SELECT
  u.id,
  COALESCE(u.raw_user_meta_data ->> 'full_name', ''),
  COALESCE(u.raw_user_meta_data ->> 'village', ''),
  CASE
    WHEN u.raw_user_meta_data ->> 'preferred_lang' = 'en' THEN 'en'
    ELSE 'mr'
  END
FROM auth.users u
ON CONFLICT (id) DO NOTHING;
