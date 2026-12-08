import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/utils';

type SwitchProps = {
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

/** Pill toggle. The thumb sits at the end (left in RTL) when on, via layout, so it mirrors correctly. */
function Switch({ value, onChange, disabled }: SwitchProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        void Haptics.selectionAsync();
        onChange(!value);
      }}
      className={cn(
        'h-8 w-14 flex-row items-center rounded-full p-1',
        value ? 'justify-end bg-primary' : 'justify-start bg-surface-3',
        disabled && 'opacity-40',
      )}
    >
      <View
        className={cn(
          'h-6 w-6 rounded-full',
          value ? 'bg-primary-foreground' : 'bg-card',
        )}
      />
    </Pressable>
  );
}

export { Switch };
