import {
  NativeEventEmitter,
  NativeModules,
  Platform,
} from 'react-native';
import type { SharedAudioIntent } from '../types';

interface NavaShareNativeModule {
  getInitialSharedAudio: () => Promise<SharedAudioIntent | null>;
  clearSharedAudio: () => void;
  addListener?: (eventName: string) => void;
  removeListeners?: (count: number) => void;
}

const nativeModule = NativeModules.NavaShareModule as
  | NavaShareNativeModule
  | undefined;

/**
 * Reads any audio file shared to Nava from Android apps (Telegram, WhatsApp,
 * File Manager, Voice Recorder) when the app was launched via ACTION_SEND.
 */
export async function getInitialSharedAudio(): Promise<SharedAudioIntent | null> {
  if (Platform.OS !== 'android' || !nativeModule?.getInitialSharedAudio) {
    return null;
  }
  try {
    const result = await nativeModule.getInitialSharedAudio();
    if (result?.uri) {
      nativeModule.clearSharedAudio?.();
      return result;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Subscribes to new incoming shared audio intents while Nava is already open.
 */
export function subscribeToSharedAudio(
  onReceive: (shared: SharedAudioIntent) => void
): () => void {
  if (Platform.OS !== 'android' || !nativeModule) {
    return () => {};
  }

  const emitter = new NativeEventEmitter(nativeModule as never);
  const sub = emitter.addListener('NavaSharedAudio', (raw: unknown) => {
    const payload = raw as SharedAudioIntent | undefined;
    if (payload?.uri) {
      nativeModule.clearSharedAudio?.();
      onReceive(payload);
    }
  });

  return () => {
    sub.remove();
  };
}
