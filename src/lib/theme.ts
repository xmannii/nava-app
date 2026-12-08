import { vars } from 'nativewind';
import type { LineSpacingPreset, ThemeId } from '../types';

export interface ThemeColors {
  id: ThemeId;
  nameFa: string;
  shortNameFa: string;
  colorScheme: 'light' | 'dark';
  statusBarStyle: 'light' | 'dark';
  background: string;
  foreground: string;
  tentativeForeground: string;
  card: string;
  surface1: string;
  surface2: string;
  surface3: string;
  primary: string;
  primaryForeground: string;
  muted: string;
  mutedForeground: string;
  brand: string;
  brandForeground: string;
  ink: string;
  hero: string;
  heroForeground: string;
  heroAccent: string;
  border: string;
  destructive: string;
  success: string;
  warning: string;
  info: string;
  keywordBg: string;
  keywordFg: string;
  bookmarkBg: string;
  bookmarkAccent: string;
  flashBorder: string;
}

export const THEME: Record<ThemeId, ThemeColors> = {
  oled: {
    id: 'oled',
    nameFa: 'تاریک (OLED)',
    shortNameFa: 'تاریک',
    colorScheme: 'dark',
    statusBarStyle: 'light',
    background: '#000000',
    foreground: '#F4F2EA',
    tentativeForeground: '#9E9B90',
    card: '#0E0E0E',
    surface1: '#0E0E0E',
    surface2: '#171717',
    surface3: '#212121',
    primary: '#DEDBC8',
    primaryForeground: '#0A0A0A',
    muted: '#171717',
    mutedForeground: '#8E8C83',
    brand: '#DEDBC8',
    brandForeground: '#0A0A0A',
    ink: '#0E0E0E',
    hero: '#0E0E0E',
    heroForeground: '#DEDBC8',
    heroAccent: '#DEDBC8',
    border: '#232323',
    destructive: '#F06A6A',
    success: '#4CC98A',
    warning: '#F2A93B',
    info: '#6FA0F2',
    keywordBg: '#F2A93B',
    keywordFg: '#0A0A0A',
    bookmarkBg: '#1C1B17',
    bookmarkAccent: '#DEDBC8',
    flashBorder: '#F2A93B',
  },
  'warm-daylight': {
    id: 'warm-daylight',
    nameFa: 'روشن (کاغذی)',
    shortNameFa: 'روشن',
    colorScheme: 'light',
    statusBarStyle: 'dark',
    background: '#F7F6F1',
    foreground: '#0A0A0A',
    tentativeForeground: '#6E6C64',
    card: '#FFFFFF',
    surface1: '#FFFFFF',
    surface2: '#EFEDE5',
    surface3: '#E5E2D6',
    primary: '#0A0A0A',
    primaryForeground: '#DEDBC8',
    muted: '#EFEDE5',
    mutedForeground: '#6E6C64',
    brand: '#DEDBC8',
    brandForeground: '#0A0A0A',
    ink: '#0A0A0A',
    hero: '#DEDBC8',
    heroForeground: '#0A0A0A',
    heroAccent: '#0A0A0A',
    border: '#E4E1D7',
    destructive: '#D93F3F',
    success: '#22955E',
    warning: '#D9820B',
    info: '#3B76D9',
    keywordBg: '#FDE047',
    keywordFg: '#0A0A0A',
    bookmarkBg: '#F1EFE6',
    bookmarkAccent: '#0A0A0A',
    flashBorder: '#D9820B',
  },
  'high-contrast-yellow': {
    id: 'high-contrast-yellow',
    nameFa: 'کنتراست بالا (زرد)',
    shortNameFa: 'کنتراست بالا',
    colorScheme: 'dark',
    statusBarStyle: 'light',
    background: '#000000',
    foreground: '#FFFFFF',
    tentativeForeground: '#D4D4D8',
    card: '#0A0A0A',
    surface1: '#0A0A0A',
    surface2: '#171717',
    surface3: '#262626',
    primary: '#FFE600',
    primaryForeground: '#000000',
    muted: '#171717',
    mutedForeground: '#D4D4D8',
    brand: '#FFE600',
    brandForeground: '#000000',
    ink: '#0A0A0A',
    hero: '#0A0A0A',
    heroForeground: '#FFE600',
    heroAccent: '#FFE600',
    border: '#4A4A4A',
    destructive: '#FF5C5C',
    success: '#4ADE80',
    warning: '#FFE600',
    info: '#60A5FA',
    keywordBg: '#FFE600',
    keywordFg: '#000000',
    bookmarkBg: '#1F1B00',
    bookmarkAccent: '#FFE600',
    flashBorder: '#FFE600',
  },
};

export const THEME_LIST: ThemeColors[] = [
  THEME.oled,
  THEME['warm-daylight'],
  THEME['high-contrast-yellow'],
];

/** CSS variable overrides applied at the root when High-Contrast Yellow mode is active. */
export const HIGH_CONTRAST_VARS = vars({
  '--background': '0 0% 0%',
  '--foreground': '0 0% 100%',
  '--card': '0 0% 4%',
  '--card-foreground': '0 0% 100%',
  '--surface-1': '0 0% 4%',
  '--surface-2': '0 0% 9%',
  '--surface-3': '0 0% 15%',
  '--primary': '54 100% 50%',
  '--primary-foreground': '0 0% 0%',
  '--secondary': '0 0% 11%',
  '--secondary-foreground': '0 0% 100%',
  '--muted': '0 0% 9%',
  '--muted-foreground': '240 5% 84%',
  '--accent': '54 100% 12%',
  '--accent-foreground': '54 100% 50%',
  '--brand': '54 100% 50%',
  '--brand-foreground': '0 0% 0%',
  '--ink': '0 0% 4%',
  '--ink-foreground': '54 100% 50%',
  '--hero': '0 0% 4%',
  '--hero-foreground': '54 100% 50%',
  '--hero-accent': '54 100% 50%',
  '--border': '0 0% 29%',
  '--input': '0 0% 34%',
  '--ring': '54 100% 50%',
});

export const LINE_SPACING_MULTIPLIER: Record<LineSpacingPreset, number> = {
  compact: 1.4,
  comfortable: 1.62,
  spacious: 1.9,
};

export const CONTENT = 'w-full max-w-[720px] self-center';
export const FORM_CONTENT = 'w-full max-w-[640px] self-center';
