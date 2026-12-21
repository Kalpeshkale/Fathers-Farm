-- ============================================================================
-- Shetkari Rojandari (शेतकरी रोजंदारी) - Maharashtra Farm Wage & Expense App
-- Free-tier Supabase PostgreSQL Schema with Row Level Security (RLS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Farmer Profile
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  village TEXT DEFAULT '',
  taluka TEXT DEFAULT '',
  district TEXT DEFAULT '',
  preferred_lang TEXT NOT NULL DEFAULT 'mr' CHECK (preferred_lang IN ('mr', 'en')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Farms / Plots & Crops (शेत / गट व पीक)
CREATE TABLE IF NOT EXISTS public.farms_plots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  gat_number TEXT DEFAULT '',
  area_acres NUMERIC(8,2) NOT NULL DEFAULT 1.0,
  crop_name TEXT NOT NULL DEFAULT '',
  season TEXT NOT NULL DEFAULT 'kharif' CHECK (season IN ('kharif', 'rabi', 'summer', 'annual')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Workers / Mazdur Directory (मजूर यादी)
CREATE TABLE IF NOT EXISTS public.workers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'male' CHECK (category IN ('male', 'female', 'contract')),
  default_daily_rate NUMERIC(10,2) NOT NULL DEFAULT 400,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Farming Operations (शेतीची कामे - Global Presets + Custom)
CREATE TABLE IF NOT EXISTS public.farming_operations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name_mr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'leaf',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Daily Wage & Attendance Entries (दैनिक रोजंदारी व हजेरी)
CREATE TABLE IF NOT EXISTS public.wage_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  work_date DATE NOT NULL DEFAULT CURRENT_DATE,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
  plot_id UUID REFERENCES public.farms_plots(id) ON DELETE SET NULL,
  operation_code TEXT NOT NULL,
  operation_label TEXT NOT NULL DEFAULT '',
  attendance TEXT NOT NULL DEFAULT 'full' CHECK (attendance IN ('full', 'half', 'contract')),
  daily_rate NUMERIC(10,2) NOT NULL DEFAULT 0,
  wage_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  paid_today NUMERIC(10,2) NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Advances (उचल) & Settlements (जमा / हिशोब)
CREATE TABLE IF NOT EXISTS public.advances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  entry_type TEXT NOT NULL DEFAULT 'advance' CHECK (entry_type IN ('advance', 'settlement')),
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helpful Indexes for Fast Queries on Free Tier
CREATE INDEX IF NOT EXISTS idx_wage_entries_farmer_date ON public.wage_entries(farmer_id, work_date DESC);
CREATE INDEX IF NOT EXISTS idx_wage_entries_worker ON public.wage_entries(worker_id);
CREATE INDEX IF NOT EXISTS idx_wage_entries_plot ON public.wage_entries(plot_id);
CREATE INDEX IF NOT EXISTS idx_advances_farmer_worker ON public.advances(farmer_id, worker_id);

-- ============================================================================
-- Row Level Security (RLS) & Table Permissions
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farms_plots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farming_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wage_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advances ENABLE ROW LEVEL SECURITY;

-- Grant table privileges to authenticated & anon roles
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;

-- Row Level Security Policies
DROP POLICY IF EXISTS "Users manage own profile" ON public.profiles;
CREATE POLICY "Users manage own profile" ON public.profiles
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users manage own plots" ON public.farms_plots;
CREATE POLICY "Users manage own plots" ON public.farms_plots
  FOR ALL USING (auth.uid() = farmer_id) WITH CHECK (auth.uid() = farmer_id);

DROP POLICY IF EXISTS "Users manage own workers" ON public.workers;
CREATE POLICY "Users manage own workers" ON public.workers
  FOR ALL USING (auth.uid() = farmer_id) WITH CHECK (auth.uid() = farmer_id);

DROP POLICY IF EXISTS "Users read preset or own operations" ON public.farming_operations;
CREATE POLICY "Users read preset or own operations" ON public.farming_operations
  FOR SELECT USING (farmer_id IS NULL OR auth.uid() = farmer_id);

DROP POLICY IF EXISTS "Users manage own custom operations" ON public.farming_operations;
CREATE POLICY "Users manage own custom operations" ON public.farming_operations
  FOR ALL USING (auth.uid() = farmer_id) WITH CHECK (auth.uid() = farmer_id);

DROP POLICY IF EXISTS "Users manage own wage entries" ON public.wage_entries;
CREATE POLICY "Users manage own wage entries" ON public.wage_entries
  FOR ALL USING (auth.uid() = farmer_id) WITH CHECK (auth.uid() = farmer_id);

DROP POLICY IF EXISTS "Users manage own advances" ON public.advances;
CREATE POLICY "Users manage own advances" ON public.advances
  FOR ALL USING (auth.uid() = farmer_id) WITH CHECK (auth.uid() = farmer_id);

-- ============================================================================
-- Maharashtra Farming Operations Seed Data
-- ============================================================================
INSERT INTO public.farming_operations (farmer_id, code, name_mr, name_en, icon)
VALUES
  (NULL, 'ploughing', 'नांगरणी', 'Ploughing', 'tractor'),
  (NULL, 'harrowing', 'वखरणी / कोळपणी', 'Harrowing / Inter-cultivation', 'layers'),
  (NULL, 'sowing', 'पेरणी / लागवड', 'Sowing / Planting', 'sprout'),
  (NULL, 'weeding', 'निंदणी / खुरपणी', 'Weeding', 'cut'),
  (NULL, 'fertilizer', 'खत देणे', 'Fertilizer Application', 'flask'),
  (NULL, 'spraying', 'फवारणी', 'Spraying', 'water'),
  (NULL, 'irrigation', 'पाणी देणे', 'Irrigation', 'rainy'),
  (NULL, 'harvesting', 'कापणी / वेचणी / तोडणी', 'Harvesting / Picking', 'basket'),
  (NULL, 'threshing', 'मळणी', 'Threshing', 'cog'),
  (NULL, 'transport', 'वाहतूक / हमाली', 'Transport / Loading', 'car')
ON CONFLICT DO NOTHING;
