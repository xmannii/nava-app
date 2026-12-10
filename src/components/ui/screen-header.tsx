import * as Haptics from 'expo-haptics';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/theme-context';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  onBack: () => void;
  actions?: React.ReactNode;
};

/** Karo StackHeader pattern: circular bg-surface-2 back button (points right in RTL), title, trailing actions. */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  actions,
}: ScreenHeaderProps) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center gap-3 px-5 pb-3 pt-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="بازگشت"
        hitSlop={8}
        onPress={() => {
          void Haptics.selectionAsync();
          onBack();
        }}
        className="h-11 w-11 items-center justify-center rounded-full bg-surface-2 active:bg-surface-3"
      >
        <ChevronRight size={22} color={colors.foreground} strokeWidth={2.1} />
      </Pressable>

      <View className="flex-1 gap-0.5">
        <Text variant="title" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {actions ? <View className="flex-row items-center gap-2">{actions}</View> : null}
    </View>
  );
}

export function HeaderIconButton({
  icon: Icon,
  label,
  onPress,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  tone?: 'destructive';
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      className="h-11 w-11 items-center justify-center rounded-full bg-surface-2 active:bg-surface-3"
    >
      <Icon
        size={21}
        color={tone === 'destructive' ? colors.destructive : colors.foreground}
        strokeWidth={1.9}
      />
    </Pressable>
  );
}
