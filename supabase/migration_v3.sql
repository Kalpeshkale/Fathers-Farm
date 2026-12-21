-- ============================================================================
-- Father's Farm - Migration v3 (2026-12-21 fixes)
--
-- HOW TO RUN: Open your Supabase project -> SQL Editor -> paste this whole
-- file -> Run. It is idempotent (safe to run more than once) and does not
-- delete any data. Run it BEFORE using the fixed app build, because the app
-- now sends crop_cycles.sowing_date / area_acres when you fill them in.
--
-- What it fixes (from the code inspection):
--   1. crop_cycles gets sowing_date + area_acres (new crop-cycle form).
--   2. wage_entries.worker_id / advances.worker_id become nullable, matching
--      the app, which sends NULL when the worker has not synced yet
--      (previously those syncs failed with a NOT NULL violation).
--      ON DELETE behaviour changes from CASCADE to SET NULL so deleting a
--      worker no longer deletes their wage/advance history.
--   3. Revokes the broad anon grants from schema.sql (GRANT ALL ... TO anon).
--      The app only ever uses the authenticated role; RLS stays enabled.
--      NOTE: farming_operations preset rows (farmer_id IS NULL) were readable
--      by anon before; after this, only signed-in users can read them, which
--      matches how the app works (login gate). If you ever need public
--      read-only access to presets, re-grant SELECT on that one table only.
--   4. workers.avatar_url is intentionally NOT added: the fixed app removed
--      it from its types and never sends it.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Crop cycle sowing date + area
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.crop_cycles
  ADD COLUMN IF NOT EXISTS sowing_date DATE,
  ADD COLUMN IF NOT EXISTS area_acres NUMERIC(8,2);

-- ----------------------------------------------------------------------------
-- 2. Nullable worker_id on wage_entries / advances (+ keep history on delete)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'wage_entries'
  ) THEN
    ALTER TABLE public.wage_entries ALTER COLUMN worker_id DROP NOT NULL;
    ALTER TABLE public.wage_entries DROP CONSTRAINT IF EXISTS wage_entries_worker_id_fkey;
    ALTER TABLE public.wage_entries
      ADD CONSTRAINT wage_entries_worker_id_fkey
      FOREIGN KEY (worker_id) REFERENCES public.workers(id) ON DELETE SET NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'advances'
  ) THEN
    ALTER TABLE public.advances ALTER COLUMN worker_id DROP NOT NULL;
    ALTER TABLE public.advances DROP CONSTRAINT IF EXISTS advances_worker_id_fkey;
    ALTER TABLE public.advances
      ADD CONSTRAINT advances_worker_id_fkey
      FOREIGN KEY (worker_id) REFERENCES public.workers(id) ON DELETE SET NULL;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Revoke anon access granted by schema.sql; keep authenticated access.
--    RLS policies are unchanged and still restrict rows to the owner.
-- ----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Make sure RLS is still on for every app table (no-op if already enabled).
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'farms_plots', 'workers', 'farming_operations',
    'wage_entries', 'advances', 'crop_cycles', 'tractor_owners',
    'land_prep_entries', 'krushi_shops', 'input_purchases',
    'cotton_picking_entries', 'brokers', 'crop_sales', 'loans'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = t
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 4. Helpful indexes for the new crop-cycle lookups (idempotent)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_input_purchases_cycle
  ON public.input_purchases(crop_cycle_id);
CREATE INDEX IF NOT EXISTS idx_cotton_picking_cycle
  ON public.cotton_picking_entries(crop_cycle_id);
CREATE INDEX IF NOT EXISTS idx_crop_sales_cycle
  ON public.crop_sales(crop_cycle_id);
CREATE INDEX IF NOT EXISTS idx_land_prep_cycle
  ON public.land_prep_entries(crop_cycle_id);
