export type CyclePhase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

/**
 * Design tokens extracted from Stitch project 10546345320036840325 ("Warm Botanical Wellness")
 * combined with Flowly's strict zero-blue, zero-purple palette.
 */
export const palette = {
  // Core requested palette
  rose: '#E8607A',
  deepRose: '#B83A5A',
  coral: '#FF8A7A',
  peach: '#FFD9C7',
  blush: '#FFF6F3',
  sage: '#8FB996',
  gold: '#F2C56B',
  text: '#3B2A2E',

  // Stitch Material-inspired warm botanical tokens
  primary: '#A72E4A',
  onPrimary: '#FFFFFF',
  primaryContainer: '#B83A5A',
  onPrimaryContainer: '#FFFBFF',
  primaryFixed: '#FFD9DD',
  primaryFixedDim: '#FFB2BC',
  onPrimaryFixed: '#400012',
  onPrimaryFixedVariant: '#8A1736',

  secondary: '#9F4035',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#FF8A7A',
  onSecondaryContainer: '#752219',
  secondaryFixed: '#FFDAD5',
  secondaryFixedDim: '#FFB4A9',
  onSecondaryFixed: '#410000',
  onSecondaryFixedVariant: '#7F2920',

  tertiary: '#3E6447',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#486F50',
  onTertiaryContainer: '#F6FFF4',
  tertiaryFixed: '#C1EDC8',
  tertiaryFixedDim: '#A6D1AD',
  onTertiaryFixed: '#00210C',
  onTertiaryFixedVariant: '#284F33',

  // High-contrast UI graphics / ring / chart / focus tokens (all >=3:1 on cards & tracks)
  roseRing: '#CF3F5E',
  sageRing: '#497552',
  goldRing: '#9A650C',
  coralRing: '#C24B3C',
  focusRing: '#A72E4A',
  backdrop: 'rgba(59, 42, 46, 0.42)',
  tertiaryFixedTint: 'rgba(193, 237, 200, 0.42)',

  // Soft gold tints for ovulation phase accents
  goldFixed: '#FDECC8',
  goldDeep: '#7A5412',

  // Surfaces & neutrals (strictly warm blush / warm charcoal)
  background: '#FFF8F6',
  surface: '#FFF8F6',
  surfaceBright: '#FFF8F6',
  surfaceDim: '#E1D8D5',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#FBF2EF',
  surfaceContainer: '#F5ECE9',
  surfaceContainerHigh: '#EFE6E3',
  surfaceContainerHighest: '#E9E1DE',
  inverseSurface: '#342F2E',
  inverseOnSurface: '#F8EFEC',

  onSurface: '#1E1B19',
  onSurfaceVariant: '#574144',
  mutedText: '#7A6368',
  outline: '#8A7173',
  outlineVariant: '#DEBFC2',

  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#93000A',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  gutter: 16,
  margin: 20,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  sm: 8,
  default: 16,
  md: 24,
  lg: 32,
  xl: 48,
  full: 9999,
} as const;

export const typography = {
  fontFamily: {
    regular: 'Nunito_400Regular',
    semiBold: 'Nunito_600SemiBold',
    bold: 'Nunito_700Bold',
    extraBold: 'Nunito_800ExtraBold',
  },
  displayLg: {
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: -0.5,
  },
  displayLgMobile: {
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.4,
  },
  headlineLg: {
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.25,
  },
  headlineMd: {
    fontSize: 22,
    lineHeight: 28,
  },
  headlineSm: {
    fontSize: 18,
    lineHeight: 24,
  },
  bodyLg: {
    fontSize: 16,
    lineHeight: 24,
  },
  bodyMd: {
    fontSize: 14,
    lineHeight: 21,
  },
  bodySm: {
    fontSize: 12,
    lineHeight: 18,
  },
  labelLg: {
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.15,
  },
  labelMd: {
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.13,
  },
  labelSm: {
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.22,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: '#B83A5A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 3,
  },
  soft: {
    shadowColor: '#3B2A2E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  cta: {
    shadowColor: '#A72E4A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 5,
  },
  sheet: {
    shadowColor: '#B83A5A',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 8,
  },
} as const;

export interface PhaseAccent {
  phase: CyclePhase;
  label: string;
  shortLabel: string;
  accent: string;
  accentDeep: string;
  tint: string;
  onTint: string;
  ringColor: string;
}

export const phaseAccents: Record<CyclePhase, PhaseAccent> = {
  menstrual: {
    phase: 'menstrual',
    label: 'Menstrual Phase',
    shortLabel: 'Period',
    accent: palette.rose,
    accentDeep: palette.primary,
    tint: palette.primaryFixed,
    onTint: palette.onPrimaryFixedVariant,
    ringColor: palette.roseRing,
  },
  follicular: {
    phase: 'follicular',
    label: 'Follicular Phase',
    shortLabel: 'Follicular',
    accent: palette.sage,
    accentDeep: palette.tertiary,
    tint: palette.tertiaryFixed,
    onTint: palette.onTertiaryFixedVariant,
    ringColor: palette.sageRing,
  },
  ovulation: {
    phase: 'ovulation',
    label: 'Ovulation Phase',
    shortLabel: 'Ovulation',
    accent: palette.gold,
    accentDeep: palette.goldDeep,
    tint: palette.goldFixed,
    onTint: palette.goldDeep,
    ringColor: palette.goldRing,
  },
  luteal: {
    phase: 'luteal',
    label: 'Luteal Phase',
    shortLabel: 'Luteal',
    accent: palette.coral,
    accentDeep: palette.secondary,
    tint: palette.secondaryFixed,
    onTint: palette.onSecondaryFixedVariant,
    ringColor: palette.coralRing,
  },
};

/**
 * Explicit React Navigation theme overriding all system blue defaults.
 */
export const flowlyNavigationTheme = {
  dark: false,
  colors: {
    primary: palette.primary,
    background: palette.background,
    card: palette.surfaceContainerLowest,
    text: palette.text,
    border: palette.outlineVariant,
    notification: palette.rose,
  },
  fonts: {
    regular: { fontFamily: typography.fontFamily.regular, fontWeight: '400' as const },
    medium: { fontFamily: typography.fontFamily.semiBold, fontWeight: '600' as const },
    bold: { fontFamily: typography.fontFamily.bold, fontWeight: '700' as const },
    heavy: { fontFamily: typography.fontFamily.extraBold, fontWeight: '800' as const },
  },
};
