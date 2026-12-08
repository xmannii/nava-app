import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { AppTheme } from '../theme/themes';
import { FONT_FAMILY } from '../theme/themes';
import type { AudioMetrics } from '../types';

interface Props {
  isListening: boolean;
  metrics: AudioMetrics;
  theme: AppTheme;
  reducedMotion: boolean;
}

const BAR_WEIGHTS = [0.45, 0.85, 1.0, 0.72, 0.48];

/**
 * Whisper-minimal live acoustic strip (shadcn/ui style):
 * Hidden completely when idle so the caption canvas breathes.
 * Shows compact animated micro-bars + concise acoustic feedback when listening.
 */
export const AudioLevelMeter: React.FC<Props> = ({
  isListening,
  metrics,
  theme,
  reducedMotion,
}) => {
  if (!isListening) {
    return null;
  }

  const feedback = (() => {
    switch (metrics.status) {
      case 'too-quiet':
        return {
          label: 'صدا ضعیف است — گوشی را نزدیک‌تر بگیرید',
          color: theme.warning,
        };
      case 'loud':
        return {
          label: 'صدای محیط زیاد است',
          color: theme.warning,
        };
      case 'good':
        return {
          label: 'دریافت شفاف صدا',
          color: theme.success,
        };
      case 'silent':
      default:
        return {
          label: 'منتظر شروع صحبت...',
          color: theme.mutedFg,
        };
    }
  })();

  const barColor =
    metrics.status === 'good'
      ? theme.success
      : metrics.status === 'too-quiet' || metrics.status === 'loud'
        ? theme.warning
        : theme.fg;

  return (
    <View
      style={[
        styles.strip,
        {
          borderBottomColor: theme.border,
          backgroundColor: theme.bg,
        },
      ]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={feedback.label}
    >
      <View style={styles.barsRow}>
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
              style={[
                styles.bar,
                {
                  height,
                  backgroundColor: barColor,
                  opacity: metrics.status === 'silent' ? 0.35 : 0.95,
                },
              ]}
            />
          );
        })}
      </View>

      <Text
        style={[
          styles.label,
          { color: feedback.color, fontFamily: FONT_FAMILY.medium },
        ]}
        numberOfLines={1}
      >
        {feedback.label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 18,
    gap: 3,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
  label: {
    flex: 1,
    fontSize: 12.5,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
});
