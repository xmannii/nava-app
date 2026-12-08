import * as React from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/theme-context';
import type { AudioMetrics } from '@/types';

interface Props {
  isListening: boolean;
  metrics: AudioMetrics;
  reducedMotion: boolean;
}

const BAR_WEIGHTS = [0.45, 0.85, 1.0, 0.72, 0.48];

/**
 * Karo-styled acoustic feedback strip: hidden when idle so the caption canvas breathes.
 */
export const AudioLevelMeter: React.FC<Props> = ({
  isListening,
  metrics,
  reducedMotion,
}) => {
  const colors = useThemeColors();

  if (!isListening) {
    return null;
  }

  const feedback = (() => {
    switch (metrics.status) {
      case 'too-quiet':
        return {
          label: 'صدا ضعیف است — گوشی را نزدیک‌تر بگیرید',
          color: colors.warning,
        };
      case 'loud':
        return {
          label: 'صدای محیط زیاد است',
          color: colors.warning,
        };
      case 'good':
        return {
          label: 'دریافت شفاف صدا',
          color: colors.success,
        };
      case 'silent':
      default:
        return {
          label: 'منتظر شروع صحبت...',
          color: colors.mutedForeground,
        };
    }
  })();

  const barColor =
    metrics.status === 'good'
      ? colors.success
      : metrics.status === 'too-quiet' || metrics.status === 'loud'
        ? colors.warning
        : colors.primary;

  return (
    <View
      className="mx-5 mb-2 flex-row items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5"
      accessible
      accessibilityRole="text"
      accessibilityLabel={feedback.label}
    >
      <View className="flex-1 flex-row items-center gap-2">
        <View
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: feedback.color }}
        />
        <Text
          className="flex-1 text-xs font-medium"
          style={{ color: feedback.color }}
          numberOfLines={1}
        >
          {feedback.label}
        </Text>
      </View>

      <View className="h-[18px] flex-row items-center gap-[3px]">
        {BAR_WEIGHTS.map((weight, idx) => {
          const active = reducedMotion
            ? metrics.status === 'silent'
              ? 0.2
              : 0.75
            : Math.max(0.18, Math.min(1, metrics.level * weight * 1.3));
          const height = Math.round(4 + active * 14);
          return (
            <View
              key={idx}
              className="w-[3px] rounded-full"
              style={{
                height,
                backgroundColor: barColor,
                opacity: metrics.status === 'silent' ? 0.35 : 0.95,
              }}
            />
          );
        })}
      </View>
    </View>
  );
};
