import * as Slot from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Text as RNText } from 'react-native';

import { cn } from '@/lib/utils';

const textVariants = cva('font-sans text-base text-foreground', {
  variants: {
    variant: {
      default: '',
      display: 'text-4xl font-extrabold leading-[52px]',
      h1: 'text-3xl font-bold leading-[44px]',
      h2: 'text-2xl font-bold leading-9',
      h3: 'text-xl font-semibold leading-8',
      title: 'text-lg font-semibold leading-7',
      body: 'text-base leading-7',
      small: 'text-sm leading-6',
      caption: 'text-xs leading-5 text-muted-foreground',
      muted: 'text-sm leading-6 text-muted-foreground',
    },
  },
  defaultVariants: { variant: 'default' },
});

/** Lets parents (Button, Badge, Card) cascade text styles to nested <Text>. */
const TextClassContext = React.createContext<string | undefined>(undefined);

type TextProps = React.ComponentProps<typeof RNText> &
  VariantProps<typeof textVariants> & { asChild?: boolean };

function Text({ className, variant, asChild = false, ...props }: TextProps) {
  const textClass = React.useContext(TextClassContext);
  const Component = asChild ? Slot.Text : RNText;
  return (
    <Component
      className={cn(textVariants({ variant }), textClass, className)}
      {...props}
    />
  );
}

export { Text, TextClassContext, textVariants };
export type { TextProps };
