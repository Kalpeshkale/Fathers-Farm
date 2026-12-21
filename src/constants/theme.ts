export const COLORS = {
  bg: '#FBF8F1',
  surface: '#FFFFFF',
  border: '#E3DDCB',
  barTrack: '#EFE9D8',

  green: '#2E7D32',
  greenTint: '#2E7D321F',
  greenActiveTint: '#2E7D3214',
  greenSubtext: '#E8F5E9',

  amber: '#8A5A00',
  amberTint: '#8A5A001F',
  amberBannerBg: '#FFF3D6',
  amberBannerBorder: '#E8C877',

  red: '#B71C1C',
  redTint: '#B71C1C1F',

  blue: '#1F5E8A',
  blueTint: '#1F5E8A1F',
  purple: '#6A4C93',
  purpleTint: '#6A4C931F',
  teal: '#00695C',
  tealTint: '#00695C1F',
  brown: '#6D4C41',
  brownTint: '#6D4C411F',
  indigo: '#3949AB',
  indigoTint: '#3949AB1F',

  text: '#1F2A1F',
  textSecondary: '#5B5B55',
  white: '#FFFFFF',
} as const;

export const RADII = {
  input: 14,
  iconBox: 16,
  card: 18,
  quickCard: 20,
  pill: 24,
} as const;

/** Soft card shadow used across screens (light polish, keeps contrast). */
export const CARD_SHADOW = {
  shadowColor: '#3E4A2A',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.08,
  shadowRadius: 6,
  elevation: 2,
} as const;
