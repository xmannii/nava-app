import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { View } from 'react-native';

import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-0.5',
  {
    variants: {
      variant: {
        default: 'bg-surface-2',
        brand: 'bg-brand',
        success: 'bg-success/15',
        warning: 'bg-warning/15',
        destructive: 'bg-destructive/15',
        info: 'bg-info/15',
        outline: 'border border-border',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

const badgeTextVariants = cva('font-sans text-xs font-medium', {
  variants: {
    variant: {
      default: 'text-foreground',
      brand: 'text-brand-foreground',
      success: 'text-success',
      warning: 'text-warning',
      destructive: 'text-destructive',
      info: 'text-info',
      outline: 'text-foreground',
    },
  },
  defaultVariants: { variant: 'default' },
});

type BadgeProps = React.ComponentProps<typeof View> &
  VariantProps<typeof badgeVariants>;

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <TextClassContext.Provider value={badgeTextVariants({ variant })}>
      <View className={cn(badgeVariants({ variant }), className)} {...props} />
    </TextClassContext.Provider>
  );
}

export { Badge, badgeVariants };
export type { BadgeProps };
