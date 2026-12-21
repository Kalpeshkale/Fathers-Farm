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

/**
 * Crops grown in Kalpesh's area only, with the season each is sown in.
 * Kharif: Cotton, Soybean, Tur. Rabi: Wheat, Chana. Summer: Cotton.
 */
export const AREA_CROPS: {
  code: string;
  mr: string;
  en: string;
  seasons: SeasonType[];
}[] = [
  { code: 'cotton', mr: 'कापूस', en: 'Cotton', seasons: ['kharif', 'summer'] },
  { code: 'soybean', mr: 'सोयाबीन', en: 'Soybean', seasons: ['kharif'] },
  { code: 'tur', mr: 'तूर', en: 'Tur', seasons: ['kharif'] },
  { code: 'wheat', mr: 'गहू', en: 'Wheat', seasons: ['rabi'] },
  { code: 'chana', mr: 'हरभरा', en: 'Chana', seasons: ['rabi'] },
];

export function cropsForSeason(season: SeasonType) {
  return AREA_CROPS.filter((c) => c.seasons.includes(season));
}

/** Season year: Rabi sown Nov/Dec belongs to that year, Jan-Mar to last year. */
export function seasonYear(season: SeasonType, date: Date = new Date()): number {
  return season === 'rabi' && date.getMonth() <= 2
    ? date.getFullYear() - 1
    : date.getFullYear();
}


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
