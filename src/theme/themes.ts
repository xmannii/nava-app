import type { LineSpacingPreset, ThemeId } from '../types';

/**
 * shadcn/ui-faithful semantic design tokens adapted for Deaf/HoH accessibility.
 * - `oled`: Zinc-950 monochrome dark (calm, zero glare, battery friendly)
 * - `high-contrast-yellow`: Pure black + broadcast caption yellow (low vision)
 * - `warm-daylight`: Crisp Zinc/White light mode (outdoor sunlight legibility)
 */
export interface AppTheme {
  id: ThemeId;
  nameFa: string;
  shortNameFa: string;
  descriptionFa: string;
  statusBarStyle: 'light' | 'dark';

  // Core shadcn/ui semantic surfaces
  bg: string;
  card: string;
  popover: string;
  secondary: string;
  muted: string;
  border: string;
  inputBorder: string;

  // Typography
  fg: string;
  fgTentative: string;
  mutedFg: string;

  // Primary inverted CTA (white on dark zinc, zinc-900 on light)
  primary: string;
  primaryFg: string;

  // Semantic accents
  destructive: string;
  destructiveFg: string;
  destructiveSoft: string;
  success: string;
  warning: string;

  // Accessibility highlights
  keywordBg: string;
  keywordFg: string;
  bookmarkBg: string;
  bookmarkAccent: string;
  flashBorder: string;
  scrim: string;
}

export const THEMES: Record<ThemeId, AppTheme> = {
  oled: {
    id: 'oled',
    nameFa: 'تاریک مینیمال (Zinc)',
    shortNameFa: 'تاریک',
    descriptionFa: 'پس‌زمینه تیره و آرام برای مطالعه طولانی و کم‌مصرف',
    statusBarStyle: 'light',
    bg: '#09090B',
    card: '#111113',
    popover: '#18181B',
    secondary: '#18181B',
    muted: '#27272A',
    border: '#27272A',
    inputBorder: '#3F3F46',
    fg: '#FAFAFA',
    fgTentative: '#A1A1AA',
    mutedFg: '#71717A',
    primary: '#FAFAFA',
    primaryFg: '#09090B',
    destructive: '#EF4444',
    destructiveFg: '#FFFFFF',
    destructiveSoft: 'rgba(239, 68, 68, 0.14)',
    success: '#22C55E',
    warning: '#F59E0B',
    keywordBg: '#FDE047',
    keywordFg: '#09090B',
    bookmarkBg: 'rgba(250, 250, 250, 0.06)',
    bookmarkAccent: '#FAFAFA',
    flashBorder: '#FDE047',
    scrim: 'rgba(0, 0, 0, 0.72)',
  },
  'high-contrast-yellow': {
    id: 'high-contrast-yellow',
    nameFa: 'کنتراست بالای زرد و سیاه',
    shortNameFa: 'کنتراست',
    descriptionFa: 'استاندارد زیرنویس برای حداکثر وضوح و کم‌بینایی',
    statusBarStyle: 'light',
    bg: '#000000',
    card: '#0D0D00',
    popover: '#171600',
    secondary: '#171600',
    muted: '#292700',
    border: '#423F00',
    inputBorder: '#706B00',
    fg: '#FFE600',
    fgTentative: '#BFA92A',
    mutedFg: '#9C8F3D',
    primary: '#FFE600',
    primaryFg: '#000000',
    destructive: '#FF453A',
    destructiveFg: '#000000',
    destructiveSoft: 'rgba(255, 69, 58, 0.2)',
    success: '#4ADE80',
    warning: '#FFFFFF',
    keywordBg: '#FFFFFF',
    keywordFg: '#000000',
    bookmarkBg: 'rgba(255, 230, 0, 0.12)',
    bookmarkAccent: '#FFE600',
    flashBorder: '#FFFFFF',
    scrim: 'rgba(0, 0, 0, 0.82)',
  },
  'warm-daylight': {
    id: 'warm-daylight',
    nameFa: 'روشن مینیمال',
    shortNameFa: 'روشن',
    descriptionFa: 'کنتراست شفاف و تمیز برای روز و فضای باز',
    statusBarStyle: 'dark',
    bg: '#FFFFFF',
    card: '#FAFAFA',
    popover: '#FFFFFF',
    secondary: '#F4F4F5',
    muted: '#E4E4E7',
    border: '#E4E4E7',
    inputBorder: '#D4D4D8',
    fg: '#09090B',
    fgTentative: '#71717A',
    mutedFg: '#71717A',
    primary: '#18181B',
    primaryFg: '#FAFAFA',
    destructive: '#DC2626',
    destructiveFg: '#FFFFFF',
    destructiveSoft: 'rgba(220, 38, 38, 0.1)',
    success: '#16A34A',
    warning: '#D97706',
    keywordBg: '#FEF08A',
    keywordFg: '#09090B',
    bookmarkBg: '#F4F4F5',
    bookmarkAccent: '#18181B',
    flashBorder: '#D97706',
    scrim: 'rgba(9, 9, 11, 0.5)',
  },
};

export const THEME_LIST: AppTheme[] = [
  THEMES.oled,
  THEMES['warm-daylight'],
  THEMES['high-contrast-yellow'],
];

export const LINE_SPACING_MULTIPLIER: Record<LineSpacingPreset, number> = {
  compact: 1.48,
  comfortable: 1.68,
  spacious: 1.92,
};

export const FONT_FAMILY = {
  regular: 'Vazirmatn_400Regular',
  medium: 'Vazirmatn_500Medium',
  semiBold: 'Vazirmatn_600SemiBold',
  bold: 'Vazirmatn_700Bold',
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;
