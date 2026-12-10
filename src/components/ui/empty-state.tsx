import type { LucideIcon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';

type Action = { label: string; onPress: () => void };

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: Action;
  ghost?: 'rows' | 'captions';
  activeIconTone?: 'default' | 'success';
};

/** Karo-style empty state: subtle faded ghost preview, overlapping primary icon badge, crisp copy. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  ghost = 'rows',
  activeIconTone = 'default',
}: EmptyStateProps) {
  const colors = useThemeColors();
  return (
    <View className="w-full items-center pt-2">
      <View className="w-full">
        {ghost === 'captions' ? <GhostCaptions /> : <GhostRows />}
      </View>
      <View
        style={{
          backgroundColor:
            activeIconTone === 'success' ? colors.success : colors.primary,
        }}
        className="-mt-7 h-14 w-14 items-center justify-center rounded-full border-4 border-background"
      >
        <Icon
          size={22}
          color={
            activeIconTone === 'success' ? '#FFFFFF' : colors.primaryForeground
          }
          strokeWidth={2}
        />
      </View>
      <View className="mt-4 w-full items-center gap-1.5 px-4">
        <Text variant="title" className="w-full text-center">
          {title}
        </Text>
        {description ? (
          <Text variant="muted" className="w-full max-w-[300px] text-center">
            {description}
          </Text>
        ) : null}
      </View>
      {action ? (
        <Button className="mt-5 px-6" onPress={action.onPress}>
          <Text>{action.label}</Text>
        </Button>
      ) : null}
    </View>
  );
}

function GhostRows() {
  return (
    <View className="overflow-hidden rounded-xl border border-border bg-card">
      {[1, 0.55, 0.28].map((opacity, i) => (
        <View
          key={i}
          style={{ opacity }}
          className={cn(
            'flex-row items-center gap-3 p-4',
            i < 2 && 'border-b border-border',
          )}
        >
          <View className="h-9 w-9 rounded-full bg-surface-3" />
          <View className="flex-1 gap-2">
            <View className="h-2.5 w-2/5 rounded-full bg-surface-3" />
            <View className="h-2 w-3/5 rounded-full bg-surface-2" />
          </View>
          <View className="h-2.5 w-10 rounded-full bg-surface-3" />
        </View>
      ))}
    </View>
  );
}

function GhostCaptions() {
  return (
    <View className="gap-2.5 rounded-xl border border-border bg-card p-5">
      {[1, 0.6, 0.3].map((opacity, i) => (
        <View key={i} style={{ opacity }} className="gap-2">
          <View
            className={cn(
              'h-3 rounded-full bg-surface-3',
              i === 0 ? 'w-4/5' : i === 1 ? 'w-3/5' : 'w-2/5',
            )}
          />
          <View
            className={cn(
              'h-2.5 rounded-full bg-surface-2',
              i === 0 ? 'w-3/5' : i === 1 ? 'w-1/2' : 'w-1/3',
            )}
          />
        </View>
      ))}
    </View>
  );
}
