-- ============================================================================
-- Father's Farm (शेतकरी हिशेब) - Full Supabase PostgreSQL Migration (v2)
-- Safe to run on an existing database (idempotent) or a fresh Supabase project.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Extend existing farms_plots with Rented Farm (भाड्याचे शेत) columns
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.farms_plots
  ADD COLUMN IF NOT EXISTS farm_type TEXT NOT NULL DEFAULT 'own' CHECK (farm_type IN ('own', 'rented')),
  ADD COLUMN IF NOT EXISTS owner_name TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS yearly_rent_amount NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS paid_rent_amount NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rent_due_amount NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS agreement_date DATE,
  ADD COLUMN IF NOT EXISTS lease_year TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT '';

-- ----------------------------------------------------------------------------
-- 2. Crop Cycles (पीक व हंगाम)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crop_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  farm_id UUID REFERENCES public.farms_plots(id) ON DELETE CASCADE,
  crop_name TEXT NOT NULL,
  season TEXT NOT NULL DEFAULT 'kharif' CHECK (season IN ('kharif', 'rabi', 'summer')),
  year INTEGER NOT NULL DEFAULT EXTRACT(YEAR FROM NOW())::INTEGER,
  harvested_qty_quintals NUMERIC(10,2) NOT NULL DEFAULT 0,
  sold_qty_quintals NUMERIC(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. Tractor Owners & Land Prep / Machine Work (ट्रॅक्टर व कापणी कामे)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tractor_owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.land_prep_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  farm_id UUID REFERENCES public.farms_plots(id) ON DELETE SET NULL,
  crop_cycle_id UUID REFERENCES public.crop_cycles(id) ON DELETE SET NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  work_type TEXT NOT NULL,
  tractor_owner_name TEXT NOT NULL DEFAULT '',
  rate_type TEXT NOT NULL DEFAULT 'per_acre' CHECK (rate_type IN ('hourly', 'per_acre')),
  rate NUMERIC(10,2) NOT NULL DEFAULT 0,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance_due NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. Krushi Shops & Input Purchases (बियाणे, खत, फवारणी)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.krushi_shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  location TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.input_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  crop_cycle_id UUID REFERENCES public.crop_cycles(id) ON DELETE SET NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  shop_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('seed', 'fertilizer', 'spray')),
  item_name TEXT NOT NULL,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'bag' CHECK (unit IN ('bag', 'kg', 'litre')),
  rate NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance_due NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. Cotton Picking Entries (कापूस वजन - मण प्रमाणे)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cotton_picking_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  crop_cycle_id UUID REFERENCES public.crop_cycles(id) ON DELETE SET NULL,
  worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
  weight_kg NUMERIC(10,2) NOT NULL DEFAULT 0,
  man_count NUMERIC(10,2) NOT NULL DEFAULT 0,
  rate_per_man NUMERIC(10,2) NOT NULL DEFAULT 200,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  advance_deduction NUMERIC(12,2) NOT NULL DEFAULT 0,
  net_payable NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. Brokers & Crop Sales (दलाल व पीक विक्री)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.brokers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  mandi_name TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.crop_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  crop_cycle_id UUID REFERENCES public.crop_cycles(id) ON DELETE SET NULL,
  crop_name TEXT NOT NULL,
  quantity_quintals NUMERIC(10,2) NOT NULL DEFAULT 0,
  rate_per_quintal NUMERIC(10,2) NOT NULL DEFAULT 0,
  broker_name TEXT NOT NULL DEFAULT '',
  gross_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  deductions NUMERIC(12,2) NOT NULL DEFAULT 0,
  net_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  received_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  pending_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. Loans / Udhari (उधारी / उचल)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  lender_type TEXT NOT NULL CHECK (lender_type IN ('broker', 'relative', 'bachat_gat')),
  lender_name TEXT NOT NULL,
  principal_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  interest_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  interest_period TEXT NOT NULL DEFAULT 'monthly' CHECK (interest_period IN ('monthly', 'yearly')),
  accrued_interest NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance_due NUMERIC(12,2) NOT NULL DEFAULT 0,
  linked_sale_id UUID REFERENCES public.crop_sales(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. Indexes for fast farmer-scoped queries
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_crop_cycles_farmer ON public.crop_cycles(farmer_id, farm_id);
CREATE INDEX IF NOT EXISTS idx_tractor_owners_farmer ON public.tractor_owners(farmer_id);
CREATE INDEX IF NOT EXISTS idx_land_prep_farmer_date ON public.land_prep_entries(farmer_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_krushi_shops_farmer ON public.krushi_shops(farmer_id);
CREATE INDEX IF NOT EXISTS idx_input_purchases_farmer_date ON public.input_purchases(farmer_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_cotton_picking_farmer_date ON public.cotton_picking_entries(farmer_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_brokers_farmer ON public.brokers(farmer_id);
CREATE INDEX IF NOT EXISTS idx_crop_sales_farmer_date ON public.crop_sales(farmer_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_loans_farmer_date ON public.loans(farmer_id, date DESC);

-- ----------------------------------------------------------------------------
-- 9. Row Level Security (RLS) & Privileges
-- ----------------------------------------------------------------------------
ALTER TABLE public.crop_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tractor_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.land_prep_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.krushi_shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.input_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cotton_picking_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brokers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crop_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.crop_cycles, public.tractor_owners, public.land_prep_entries,
  public.krushi_shops, public.input_purchases, public.cotton_picking_entries,
  public.brokers, public.crop_sales, public.loans TO authenticated;

-- Ownership policies (using (select auth.uid()) for optimal query plan caching)
DROP POLICY IF EXISTS "Users manage own crop_cycles" ON public.crop_cycles;
CREATE POLICY "Users manage own crop_cycles" ON public.crop_cycles
  FOR ALL TO authenticated
  USING ((select auth.uid()) = farmer_id)
  WITH CHECK ((select auth.uid()) = farmer_id);

DROP POLICY IF EXISTS "Users manage own tractor_owners" ON public.tractor_owners;
CREATE POLICY "Users manage own tractor_owners" ON public.tractor_owners
  FOR ALL TO authenticated
  USING ((select auth.uid()) = farmer_id)
  WITH CHECK ((select auth.uid()) = farmer_id);

DROP POLICY IF EXISTS "Users manage own land_prep_entries" ON public.land_prep_entries;
CREATE POLICY "Users manage own land_prep_entries" ON public.land_prep_entries
  FOR ALL TO authenticated
  USING ((select auth.uid()) = farmer_id)
  WITH CHECK ((select auth.uid()) = farmer_id);

DROP POLICY IF EXISTS "Users manage own krushi_shops" ON public.krushi_shops;
CREATE POLICY "Users manage own krushi_shops" ON public.krushi_shops
  FOR ALL TO authenticated
  USING ((select auth.uid()) = farmer_id)
  WITH CHECK ((select auth.uid()) = farmer_id);

DROP POLICY IF EXISTS "Users manage own input_purchases" ON public.input_purchases;
CREATE POLICY "Users manage own input_purchases" ON public.input_purchases
  FOR ALL TO authenticated
  USING ((select auth.uid()) = farmer_id)
  WITH CHECK ((select auth.uid()) = farmer_id);

DROP POLICY IF EXISTS "Users manage own cotton_picking_entries" ON public.cotton_picking_entries;
CREATE POLICY "Users manage own cotton_picking_entries" ON public.cotton_picking_entries
  FOR ALL TO authenticated
  USING ((select auth.uid()) = farmer_id)
  WITH CHECK ((select auth.uid()) = farmer_id);

DROP POLICY IF EXISTS "Users manage own brokers" ON public.brokers;
CREATE POLICY "Users manage own brokers" ON public.brokers
  FOR ALL TO authenticated
  USING ((select auth.uid()) = farmer_id)
  WITH CHECK ((select auth.uid()) = farmer_id);

DROP POLICY IF EXISTS "Users manage own crop_sales" ON public.crop_sales;
CREATE POLICY "Users manage own crop_sales" ON public.crop_sales
  FOR ALL TO authenticated
  USING ((select auth.uid()) = farmer_id)
  WITH CHECK ((select auth.uid()) = farmer_id);

DROP POLICY IF EXISTS "Users manage own loans" ON public.loans;
CREATE POLICY "Users manage own loans" ON public.loans
  FOR ALL TO authenticated
  USING ((select auth.uid()) = farmer_id)
  WITH CHECK ((select auth.uid()) = farmer_id);
