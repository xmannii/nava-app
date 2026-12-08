import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Segment<T extends string> = {
  value: T;
  label: string;
  count?: number;
  dot?: boolean;
};

type SegmentedProps<T extends string> = {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** Equal-width pill switch between views or presets. */
function Segmented<T extends string>({
  segments,
  value,
  onChange,
}: SegmentedProps<T>) {
  return (
    <View className="h-12 flex-row rounded-full bg-surface-2 p-1">
      {segments.map((s) => {
        const selected = s.value === value;
        return (
          <Pressable
            key={s.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              void Haptics.selectionAsync();
              onChange(s.value);
            }}
            className={cn(
              'flex-1 flex-row items-center justify-center gap-1.5 rounded-full',
              selected && 'bg-card',
            )}
          >
            <Text
              className={cn(
                'text-sm',
                selected
                  ? 'font-semibold text-foreground'
                  : 'text-muted-foreground',
              )}
            >
              {s.label}
            </Text>
            {s.count !== undefined ? (
              <Text
                className={cn(
                  'text-xs',
                  selected ? 'text-muted-foreground' : 'text-muted-foreground/70',
                )}
              >
                {s.count}
              </Text>
            ) : null}
            {s.dot ? (
              <View className="h-2 w-2 rounded-full bg-destructive" />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export { Segmented };
export type { Segment, SegmentedProps };
