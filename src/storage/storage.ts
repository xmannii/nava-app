import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_MODEL_ID } from '../asr/models';
import type { AppSettings, SavedSession } from '../types';

const SETTINGS_KEY = '@nava/settings/v1';
const HISTORY_KEY = '@nava/history/v1';
const MAX_SAVED_SESSIONS = 60;

export const DEFAULT_QUICK_PHRASES: string[] = [
  'من ناشنوا / کم‌شنوا هستم. لطفاً کمی آهسته‌تر و رو به گوشی صحبت کنید.',
  'ببخشید متوجه نشدم، ممکن است دوباره تکرار کنید؟',
  'لطفاً روی گوشی یا کاغذ بنویسید.',
  'ممنونم از صبر و همکاری شما.',
  'لطفاً شماره نوبت یا آدرس را آرام بگویید.',
];

export const DEFAULT_KEYWORDS: string[] = ['نوبت', 'شماره', 'اورژانس'];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'oled',
  fontSize: 28,
  lineSpacing: 'comfortable',
  keywords: DEFAULT_KEYWORDS,
  keywordVibration: true,
  keywordScreenFlash: true,
  speechStartHaptic: true,
  keepScreenAwake: true,
  reducedMotion: false,
  autoStartListening: false,
  incognitoMode: false,
  quickPhrases: DEFAULT_QUICK_PHRASES,
  selectedModelId: DEFAULT_MODEL_ID,
  decodingMethod: 'greedy_search',
};

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      keywords: Array.isArray(parsed.keywords)
        ? parsed.keywords
        : DEFAULT_SETTINGS.keywords,
      quickPhrases:
        Array.isArray(parsed.quickPhrases) && parsed.quickPhrases.length > 0
          ? parsed.quickPhrases
          : DEFAULT_SETTINGS.quickPhrases,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // non-fatal local storage write error
  }
}

export async function loadHistory(): Promise<SavedSession[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveHistory(sessions: SavedSession[]): Promise<void> {
  try {
    const trimmed = sessions.slice(0, MAX_SAVED_SESSIONS);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

export async function upsertSession(
  session: SavedSession
): Promise<SavedSession[]> {
  const existing = await loadHistory();
  const filtered = existing.filter((s) => s.id !== session.id);
  const next = [session, ...filtered].slice(0, MAX_SAVED_SESSIONS);
  await saveHistory(next);
  return next;
}

export async function deleteSession(sessionId: string): Promise<SavedSession[]> {
  const existing = await loadHistory();
  const next = existing.filter((s) => s.id !== sessionId);
  await saveHistory(next);
  return next;
}

export async function clearAllHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}
