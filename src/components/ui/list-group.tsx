import * as React from 'react';
import { View } from 'react-native';

import { cn } from '@/lib/utils';

/** Rounded card that draws hairline separators between its children. */
export function ListGroup({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View
      className={cn(
        'overflow-hidden rounded-xl border border-border bg-card',
        className,
      )}
    >
      {items.map((child, i) => (
        <View
          key={i}
          className={i < items.length - 1 ? 'border-b border-border' : undefined}
        >
          {child}
        </View>
      ))}
    </View>
  );
}
