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
};

export const THEME_LIST: ThemeColors[] = [
  THEME.oled,
  THEME['warm-daylight'],
];

export const LINE_SPACING_MULTIPLIER: Record<LineSpacingPreset, number> = {
  compact: 1.4,
  comfortable: 1.62,
  spacious: 1.9,
};

export const CONTENT = 'w-full max-w-[720px] self-center';
export const FORM_CONTENT = 'w-full max-w-[640px] self-center';
