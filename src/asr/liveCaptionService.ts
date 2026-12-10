import {
  NativeEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';

import type { AppSettings } from '@/types';

export type BackgroundCaptionMode = 'idle' | 'mic' | 'internal';

export interface LiveCaptionCapabilities {
  overlayGranted: boolean;
  notificationGranted: boolean;
  micGranted: boolean;
  internalAudioSupported: boolean;
  quickTilePromptSupported: boolean;
  running: boolean;
  mode: BackgroundCaptionMode;
  overlayVisible: boolean;
}

export type BgCaptionEvent =
  | { type: 'partial'; text: string }
  | {
      type: 'final';
      text: string;
      isNewTurn: boolean;
      matchedKeywords: string[];
    }
  | {
      type: 'state';
      running: boolean;
      mode: BackgroundCaptionMode;
      overlayVisible: boolean;
    }
  | { type: 'keyword'; keyword: string }
  | { type: 'error'; message: string };

interface NativeLiveCaptionModuleType {
  getCapabilities: () => Promise<LiveCaptionCapabilities>;
  requestOverlayPermission: () => Promise<boolean>;
  syncConfig: (config: {
    keywords: string[];
    fontSize: number;
    decodingMethod: string;
    keywordVibration: boolean;
  }) => Promise<boolean>;
  startBackgroundMic: (showOverlay: boolean) => Promise<boolean>;
  startInternalAudio: (showOverlay: boolean) => Promise<boolean>;
  stopService: () => Promise<boolean>;
  setOverlayVisible: (visible: boolean) => Promise<boolean>;
  requestAddQuickTile: () => Promise<
    'added' | 'already_added' | 'declined' | 'manual'
  >;
  addListener: (eventName: string) => void;
  removeListeners: (count: number) => void;
}

const nativeModule: NativeLiveCaptionModuleType | undefined =
  Platform.OS === 'android' ? NativeModules.NavaLiveCaptionModule : undefined;

const DEFAULT_CAPABILITIES: LiveCaptionCapabilities = {
  overlayGranted: false,
  notificationGranted: true,
  micGranted: false,
  internalAudioSupported: false,
  quickTilePromptSupported: false,
  running: false,
  mode: 'idle',
  overlayVisible: false,
};

export function isLiveCaptionServiceAvailable(): boolean {
  return Boolean(nativeModule);
}

export async function getLiveCaptionCapabilities(): Promise<LiveCaptionCapabilities> {
  if (!nativeModule) return DEFAULT_CAPABILITIES;
  try {
    return await nativeModule.getCapabilities();
  } catch {
    return DEFAULT_CAPABILITIES;
  }
}

export async function requestOverlayPermission(): Promise<boolean> {
  if (!nativeModule) return false;
  try {
    return await nativeModule.requestOverlayPermission();
  } catch {
    return false;
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const apiLevel =
    typeof Platform.Version === 'number'
      ? Platform.Version
      : parseInt(String(Platform.Version), 10);
  if (apiLevel < 33) return true;

  try {
    const perm = 'android.permission.POST_NOTIFICATIONS' as const;
    const already = await PermissionsAndroid.check(perm);
    if (already) return true;
    const result = await PermissionsAndroid.request(perm, {
      title: 'اجازه اعلان برای حالت پس‌زمینه',
      message:
        'نوا برای نمایش وضعیت زیرنویس زنده در پس‌زمینه و ارسال هشدار هنگام شنیده شدن نام شما به اجازه اعلان نیاز دارد.',
      buttonPositive: 'اجازه دادن',
      buttonNegative: 'بعداً',
    });
    return result === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

export async function syncBackgroundCaptionConfig(
  settings: AppSettings,
): Promise<void> {
  if (!nativeModule) return;
  try {
    // Scale overlay text slightly more compact than full-screen captions (16..28sp)
    const overlaySize = Math.min(28, Math.max(16, Math.round(settings.fontSize * 0.72)));
    await nativeModule.syncConfig({
      keywords: settings.keywords,
      fontSize: overlaySize,
      decodingMethod: settings.decodingMethod,
      keywordVibration: settings.keywordVibration,
    });
  } catch {
    // Non-fatal
  }
}

export async function startBackgroundMicCaption(
  showOverlay: boolean,
): Promise<boolean> {
  if (!nativeModule) return false;
  return await nativeModule.startBackgroundMic(showOverlay);
}

export async function startInternalAudioCaption(
  showOverlay: boolean,
): Promise<boolean> {
  if (!nativeModule) return false;
  return await nativeModule.startInternalAudio(showOverlay);
}

export async function stopBackgroundCaptionService(): Promise<boolean> {
  if (!nativeModule) return false;
  try {
    return await nativeModule.stopService();
  } catch {
    return false;
  }
}

export async function setFloatingOverlayVisible(
  visible: boolean,
): Promise<boolean> {
  if (!nativeModule) return false;
  try {
    return await nativeModule.setOverlayVisible(visible);
  } catch {
    return false;
  }
}

export async function requestAddQuickSettingsTile(): Promise<
  'added' | 'already_added' | 'declined' | 'manual'
> {
  if (!nativeModule) return 'manual';
  try {
    return await nativeModule.requestAddQuickTile();
  } catch {
    return 'manual';
  }
}

export function subscribeToBackgroundCaptions(
  onEvent: (event: BgCaptionEvent) => void,
): () => void {
  if (!nativeModule) return () => {};
  const emitter = new NativeEventEmitter(
    NativeModules.NavaLiveCaptionModule,
  );
  const sub = emitter.addListener('NavaBgCaptionEvent', (raw: unknown) => {
    if (
      raw &&
      typeof raw === 'object' &&
      'type' in raw &&
      typeof (raw as { type?: unknown }).type === 'string'
    ) {
      onEvent(raw as BgCaptionEvent);
    }
  });
  return () => sub.remove();
}
