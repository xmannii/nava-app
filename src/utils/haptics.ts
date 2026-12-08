import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

/**
 * Distinct strong haptic pattern when a Deaf/HoH user's name or saved keyword
 * is detected in live speech (e.g., waiting room call, emergency, name).
 */
export function triggerKeywordAlertHaptic(): void {
  if (Platform.OS === 'android') {
    // Three unmistakable rhythmic pulses: vibrate 140ms, pause 90ms, vibrate 200ms, pause 90ms, vibrate 260ms
    Vibration.vibrate([0, 140, 90, 200, 90, 260]);
    return;
  }
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}

/**
 * Gentle single pulse when someone starts speaking after a quiet gap,
 * cueing the user to glance down at captions.
 */
export function triggerSpeechStartHaptic(): void {
  if (Platform.OS === 'android') {
    Vibration.vibrate(45);
    return;
  }
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function triggerActionHaptic(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

export function triggerSelectionHaptic(): void {
  void Haptics.selectionAsync();
}

export function triggerSuccessHaptic(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}
