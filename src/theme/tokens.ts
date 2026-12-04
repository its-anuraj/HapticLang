/**
 * Canonical HapticLang Design Tokens
 * Derived strictly from stitch_hapticlang_mobile_ui_design_system/hapticlang_design_system.md
 */
export const Colors = {
  sageGreen: '#729B83',
  onSageGreen: '#002113',
  deepSage: '#527A65',
  onDeepSage: '#FFFFFF',
  softMint: '#E5F1E9',
  onSoftMint: '#0F3725',
  paleMint: '#F0F7F2',
  onPaleMint: '#26372F',
  skyBlue: '#A9C9D8',
  onSkyBlue: '#001F29',
  softSky: '#EDF5F8',
  onSoftSky: '#143440',
  warmWhite: '#FAFBF8',
  pureWhite: '#FFFFFF',

  primaryText: '#26372F',
  secondaryText: '#506259',
  mutedText: '#75837B',
  subtleText: '#9AA69E',

  success: '#6DAB83',
  onSuccess: '#002113',
  warning: '#D5A75C',
  onWarning: '#26372F',
  error: '#D47770',
  onError: '#331014',
  info: '#7FAFC3',
  onInfo: '#001F29',

  border: '#E5EBE6',
  primary: '#527A65',
  onPrimary: '#FFFFFF',
  primaryContainer: '#E5F1E9',
  onPrimaryContainer: '#0F3725',
  secondary: '#A9C9D8',
  onSecondary: '#001F29',
  secondaryContainer: '#EDF5F8',
  onSecondaryContainer: '#143440',
  surface: '#FAFBF8',
  onSurface: '#26372F',
  surfaceLowest: '#FFFFFF',
  surfaceLow: '#F0F7F2',
  surfaceContainer: '#E5F1E9',
  onSurfaceVariant: '#506259',
  outline: '#75837B',
  outlineVariant: '#E5EBE6',
} as const;

export const Spacing = {
  minimal: 4,
  sm: 8,
  compact: 12,
  standard: 16,
  section: 20,
  lg: 24,
  major: 32,
} as const;

export const Radii = {
  sm: 10,
  input: 14,
  md: 18,
  lg: 22,
  sheet: 24,
  full: 9999,
} as const;

export const Motion = {
  stateChangeMs: 120,
  surfaceEnterMs: 240,
  pulseBeatMs: 300,
} as const;

export const FontFamilies = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;
