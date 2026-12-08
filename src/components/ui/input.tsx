import * as React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';

type InputProps = React.ComponentProps<typeof TextInput> & {
  invalid?: boolean;
  /** Rendered before the text (right side in RTL), e.g. a search icon. */
  start?: React.ReactNode;
  /** Rendered after the text (left side in RTL), e.g. a clear button. */
  end?: React.ReactNode;
  /** Left-to-right content such as phone numbers and emails. */
  ltr?: boolean;
  containerClassName?: string;
};

function Input({
  className,
  containerClassName,
  invalid,
  multiline,
  start,
  end,
  ltr,
  placeholder,
  style,
  value,
  defaultValue,
  onChangeText,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const colors = useThemeColors();
  const [focused, setFocused] = React.useState(false);
  const [typed, setTyped] = React.useState(Boolean(defaultValue));
  const empty = value !== undefined ? value.length === 0 : !typed;

  return (
    <View
      className={cn(
        'flex-row items-center gap-3 rounded-lg border bg-surface-1 px-4',
        multiline ? 'min-h-24 items-start py-3' : 'h-12',
        invalid
          ? 'border-destructive'
          : focused
            ? 'border-foreground'
            : 'border-input',
        containerClassName,
      )}
    >
      {start}
      <View className={cn('flex-1 self-stretch', !multiline && 'justify-center')}>
        {/* Android's native placeholder ignores custom fonts, so we draw it ourselves. */}
        {placeholder && empty ? (
          <Text
            pointerEvents="none"
            numberOfLines={multiline ? undefined : 1}
            className={cn(
              'absolute inset-x-0 text-base text-muted-foreground',
              multiline ? 'top-0 leading-7' : undefined,
              ltr && 'text-left',
            )}
          >
            {placeholder}
          </Text>
        ) : null}
        <TextInput
          selectionColor={colors.primary}
          cursorColor={colors.foreground}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          value={value}
          defaultValue={defaultValue}
          onChangeText={(text) => {
            setTyped(text.length > 0);
            onChangeText?.(text);
          }}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={cn(
            'w-full flex-1 p-0 text-base text-foreground',
            multiline && 'leading-7',
            ltr && 'text-left',
            className,
          )}
          style={[styles.font, style]}
          {...props}
        />
      </View>
      {end}
    </View>
  );
}

const styles = StyleSheet.create({
  font: { fontFamily: 'IRANYekanX', fontWeight: '400' },
});

export { Input };
export type { InputProps };
