import { FarmingOperation, SeasonType } from '../types/farm';

export const MAHARASHTRA_OPERATIONS: FarmingOperation[] = [
  { code: 'ploughing', name_mr: 'नांगरणी', name_en: 'Ploughing', icon: 'build-outline' },
  { code: 'harrowing', name_mr: 'वखरणी / कोळपणी', name_en: 'Harrowing / Inter-cultivation', icon: 'layers-outline' },
  { code: 'sowing', name_mr: 'पेरणी / लागवड', name_en: 'Sowing / Planting', icon: 'leaf-outline' },
  { code: 'weeding', name_mr: 'निंदणी / खुरपणी', name_en: 'Weeding', icon: 'cut-outline' },
  { code: 'fertilizer', name_mr: 'खत देणे', name_en: 'Fertilizer Application', icon: 'flask-outline' },
  { code: 'spraying', name_mr: 'फवारणी', name_en: 'Spraying', icon: 'water-outline' },
  { code: 'irrigation', name_mr: 'पाणी देणे', name_en: 'Irrigation', icon: 'rainy-outline' },
  { code: 'harvesting', name_mr: 'कापणी / वेचणी / तोडणी', name_en: 'Harvesting / Picking', icon: 'basket-outline' },
  { code: 'threshing', name_mr: 'मळणी', name_en: 'Threshing', icon: 'cog-outline' },
  { code: 'transport', name_mr: 'वाहतूक / हमाली', name_en: 'Transport / Loading', icon: 'car-outline' },
];

export const MAHARASHTRA_CROPS = [
  { code: 'soybean', mr: 'सोयाबीन', en: 'Soybean' },
  { code: 'cotton', mr: 'कापूस', en: 'Cotton' },
  { code: 'sugarcane', mr: 'ऊस', en: 'Sugarcane' },
  { code: 'onion', mr: 'कांदा', en: 'Onion' },
  { code: 'tur', mr: 'तूर', en: 'Tur (Pigeon Pea)' },
  { code: 'gram', mr: 'हरभरा', en: 'Gram (Chana)' },
  { code: 'wheat', mr: 'गहू', en: 'Wheat' },
  { code: 'jowar', mr: 'ज्वारी', en: 'Jowar' },
  { code: 'grapes', mr: 'द्राक्षे', en: 'Grapes' },
  { code: 'pomegranate', mr: 'डाळिंब', en: 'Pomegranate' },
  { code: 'rice', mr: 'भात', en: 'Rice (Paddy)' },
];


// --- Season / financial-year helpers (computed, never hard-coded) ---

/** Maharashtra season for a date: Kharif Jun-Oct, Rabi Nov-Mar, Summer Apr-May. */
export function currentSeason(date: Date = new Date()): SeasonType {
  const month = date.getMonth(); // 0 = Jan
  if (month >= 5 && month <= 9) return 'kharif';
  if (month >= 3 && month <= 4) return 'summer';
  return 'rabi';
}

export function seasonLabel(season: SeasonType, isMr: boolean): string {
  if (season === 'kharif') return isMr ? 'खरीप' : 'Kharif';
  if (season === 'rabi') return isMr ? 'रब्बी' : 'Rabi';
  return isMr ? 'उन्हाळी' : 'Summer';
}

/** e.g. "रब्बी हंगाम 2026" / "Rabi Season 2026" for today. */
export function currentSeasonLabel(isMr: boolean, date: Date = new Date()): string {
  const season = currentSeason(date);
  // Rabi sown in Nov/Dec belongs to that calendar year; Jan-Mar rabi was sown last year.
  const year =
    season === 'rabi' && date.getMonth() <= 2 ? date.getFullYear() - 1 : date.getFullYear();
  return isMr
    ? `${seasonLabel(season, true)} हंगाम ${year}`
    : `${seasonLabel(season, false)} Season ${year}`;
}

/** Indian financial year (Apr-Mar) label, e.g. Dec 2026 -> "2026-27", Feb 2027 -> "2026-27". */
export function financialYearLabel(date: Date = new Date()): string {
  const startYear = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}
