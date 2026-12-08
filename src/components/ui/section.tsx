import * as React from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type SectionProps = {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

export function Section({ title, action, children, className }: SectionProps) {
  return (
    <View className={cn('mt-6 gap-3', className)}>
      <View className="flex-row items-center justify-between">
        <Text variant="title">{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}
