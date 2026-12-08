import * as React from 'react';
import { View } from 'react-native';

import { cn } from '@/lib/utils';

type ProgressProps = {
  /** 0..1 */
  value: number;
  className?: string;
  barClassName?: string;
};

function Progress({ value, className, barClassName }: ProgressProps) {
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <View
      className={cn(
        'h-2 w-full overflow-hidden rounded-full bg-surface-2',
        className,
      )}
    >
      <View
        className={cn('h-full rounded-full bg-primary', barClassName)}
        style={{ width: `${Math.max(4, Math.round(clamped * 100))}%` }}
      />
    </View>
  );
}

export { Progress };
