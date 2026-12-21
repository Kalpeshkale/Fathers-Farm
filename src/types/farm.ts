export type Language = 'mr' | 'en';

export type FarmType = 'own' | 'rented';
export type SeasonType = 'kharif' | 'rabi' | 'summer';
export type RateType = 'hourly' | 'per_acre';
export type InputCategory = 'seed' | 'fertilizer' | 'spray';
export type InputUnit = 'bag' | 'kg' | 'litre';
export type LenderType = 'broker' | 'relative' | 'bachat_gat';
export type LoanInterestPeriod = 'monthly' | 'yearly';
export type WorkerCategory = 'male' | 'female' | 'contract';
export type AdvanceType = 'advance' | 'settlement';

export interface FarmingOperation {
  code: string;
  name_mr: string;
  name_en: string;
  icon: string;
}

export interface FarmPlot {
  id: string;
  name: string;
  area_acres: number;
  farm_type: FarmType;
  owner_name?: string;
  yearly_rent_amount?: number;
  paid_rent_amount?: number;
  rent_due_amount?: number;
  agreement_date?: string;
  lease_year?: string;
  image_url?: string;
  is_active: boolean;
  created_at: string;
}

export interface CropCycle {
  id: string;
  farm_id: string;
  crop_name: string;
  season: SeasonType;
  year: number;
  sowing_date?: string;
  area_acres?: number;
  harvested_qty_quintals?: number;
  sold_qty_quintals?: number;
  status: 'active' | 'completed';
  created_at: string;
}

export interface TractorOwner {
  id: string;
  name: string;
  phone: string;
}

export interface LandPrepEntry {
  id: string;
  farm_id: string;
  crop_cycle_id?: string;
  date: string;
  work_type: string;
  tractor_owner_name: string;
  rate_type: RateType;
  rate: number;
  quantity: number;
  total_amount: number;
  paid_amount: number;
  balance_due: number;
  created_at: string;
}

export interface KrushiShop {
  id: string;
  name: string;
  phone: string;
  location: string;
}

export interface InputPurchase {
  id: string;
  date: string;
  shop_name: string;
  category: InputCategory;
  item_name: string;
  quantity: number;
  unit: InputUnit;
  rate: number;
  total_amount: number;
  paid_amount: number;
  balance_due: number;
  crop_cycle_id?: string;
  created_at: string;
}

export interface Worker {
  id: string;
  name: string;
  phone: string;
  category: WorkerCategory;
  default_daily_rate: number;
  is_active: boolean;
  created_at: string;
}

export interface CottonPickingEntry {
  id: string;
  date: string;
  crop_cycle_id: string;
  worker_id: string;
  weight_kg: number;
  man_count: number;
  rate_per_man: number;
  total_amount: number;
  advance_deduction: number;
  net_payable: number;
  created_at: string;
}

export interface WageEntry {
  id: string;
  work_date: string;
  worker_id: string;
  plot_id: string | null;
  operation_code: string;
  operation_label: string;
  daily_rate: number;
  wage_amount: number;
  paid_today: number;
  notes: string;
  created_at: string;
}

export interface AdvanceEntry {
  id: string;
  worker_id: string;
  entry_date: string;
  entry_type: AdvanceType;
  amount: number;
  notes: string;
  created_at: string;
}

export interface Broker {
  id: string;
  name: string;
  phone: string;
  mandi_name: string;
}

export interface CropSale {
  id: string;
  date: string;
  crop_cycle_id: string;
  crop_name: string;
  quantity_quintals: number;
  rate_per_quintal: number;
  broker_name: string;
  gross_amount: number;
  deductions: number;
  net_amount: number;
  received_amount: number;
  pending_amount: number;
  created_at: string;
}

export interface LoanEntry {
  id: string;
  date: string;
  lender_type: LenderType;
  lender_name: string;
  principal_amount: number;
  interest_rate: number;
  interest_period: LoanInterestPeriod;
  accrued_interest: number;
  paid_amount: number;
  balance_due: number;
  linked_sale_id?: string;
  created_at: string;
}

export interface SyncQueueItem {
  id: string;
  table: string;
  action: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  created_at: string;
}
