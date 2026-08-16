/**
 * Koshur's interface tokens. The scale is intentionally small: a neutral
 * canvas, white writing surfaces, forest ink, and one saffron signal color.
 * Components should consume these names instead of inventing local hex values.
 */
export const colors = {
  background: '#F3F3F1',
  canvas: '#F3F3F1',
  card: '#FFFFFF',
  paper: '#FFFFFF',
  cardWarm: '#F4EFE5',
  ivory: '#FBF8F1',
  fill: '#ECEDE9',
  fillStrong: '#E1E3DE',
  accentBg: '#E4EEE9',
  ink: '#173A32',
  inkSoft: '#285047',
  accent: '#39705F',
  inverseSurface: '#173A32',
  inverseLabel: '#FFFFFF',
  text: '#171C1A',
  textMuted: '#707672',
  textFaint: '#9A9F9C',
  line: 'rgba(23, 28, 26, 0.08)',
  lineStrong: 'rgba(23, 28, 26, 0.15)',
  saffron: '#BD8524',
  saffronPale: '#F4E8CF',
  voice: '#79584E',
  voicePale: '#F1E7E2',
  white: '#FFFFFF',
  positive: '#4B795B',
  rose: '#9A5C54',
  moss: '#65766F',
  sage: '#AAB8B2',
  sagePale: '#E4EEE9',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  xs: 8,
  sm: 12,
  md: 20,
  lg: 28,
  xl: 36,
  full: 999,
} as const;

export const shadows = {
  card: { boxShadow: '0 1px 2px rgba(18, 30, 26, 0.04)' },
  floating: { boxShadow: '0 14px 38px rgba(18, 30, 26, 0.14)' },
} as const;
