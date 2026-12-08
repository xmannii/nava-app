import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import type { AppTheme } from '../../theme/themes';
import { FONT_FAMILY, RADIUS } from '../../theme/themes';

export type ButtonVariant =
  | 'default'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface ShadButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  theme: AppTheme;
  variant?: ButtonVariant;
  size?: ButtonSize;
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconSize?: number;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export const ShadButton: React.FC<ShadButtonProps> = ({
  theme,
  variant = 'default',
  size = 'md',
  label,
  icon,
  iconSize,
  loading = false,
  fullWidth = false,
  disabled,
  style,
  children,
  ...rest
}) => {
  const isDisabled = Boolean(disabled || loading);

  const bg = (() => {
    switch (variant) {
      case 'default':
        return theme.primary;
      case 'secondary':
        return theme.secondary;
      case 'destructive':
        return theme.destructive;
      case 'outline':
      case 'ghost':
      default:
        return 'transparent';
    }
  })();

  const fg = (() => {
    switch (variant) {
      case 'default':
        return theme.primaryFg;
      case 'destructive':
        return theme.destructiveFg;
      case 'secondary':
      case 'outline':
      case 'ghost':
      default:
        return theme.fg;
    }
  })();

  const borderColor =
    variant === 'outline' ? theme.border : 'transparent';

  const sizeStyle: ViewStyle = (() => {
    switch (size) {
      case 'sm':
        return {
          minHeight: 38,
          paddingHorizontal: 12,
          borderRadius: RADIUS.sm,
        };
      case 'lg':
        return {
          minHeight: 54,
          paddingHorizontal: 20,
          borderRadius: RADIUS.pill,
        };
      case 'icon':
        return {
          width: 44,
          height: 44,
          borderRadius: RADIUS.pill,
          paddingHorizontal: 0,
        };
      case 'md':
      default:
        return {
          minHeight: 46,
          paddingHorizontal: 16,
          borderRadius: RADIUS.md,
        };
    }
  })();

  const resolvedIconSize =
    iconSize ?? (size === 'lg' ? 22 : size === 'sm' ? 16 : 20);

  return (
    <Pressable
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.buttonBase,
        sizeStyle,
        {
          backgroundColor:
            pressed && variant === 'ghost' ? theme.secondary : bg,
          borderColor,
          borderWidth: variant === 'outline' ? 1 : 0,
          opacity: isDisabled ? 0.45 : pressed ? 0.84 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
      accessibilityRole="button"
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <Ionicons name={icon} size={resolvedIconSize} color={fg} />
      ) : null}
      {label ? (
        <Text
          style={[
            styles.buttonText,
            {
              color: fg,
              fontFamily:
                variant === 'default' || variant === 'destructive'
                  ? FONT_FAMILY.semiBold
                  : FONT_FAMILY.medium,
              fontSize: size === 'lg' ? 16 : size === 'sm' ? 13 : 14.5,
            },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      ) : null}
      {children}
    </Pressable>
  );
};

interface ShadCardProps {
  theme: AppTheme;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export const ShadCard: React.FC<ShadCardProps> = ({
  theme,
  style,
  children,
}) => (
  <View
    style={[
      styles.card,
      {
        backgroundColor: theme.card,
        borderColor: theme.border,
      },
      style,
    ]}
  >
    {children}
  </View>
);

interface ShadSeparatorProps {
  theme: AppTheme;
  style?: StyleProp<ViewStyle>;
}

export const ShadSeparator: React.FC<ShadSeparatorProps> = ({
  theme,
  style,
}) => (
  <View
    style={[
      styles.separator,
      { backgroundColor: theme.border },
      style,
    ]}
  />
);

interface ShadInputProps extends TextInputProps {
  theme: AppTheme;
  containerStyle?: StyleProp<ViewStyle>;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const ShadInput: React.FC<ShadInputProps> = ({
  theme,
  containerStyle,
  leftSlot,
  rightSlot,
  style,
  ...rest
}) => (
  <View
    style={[
      styles.inputWrap,
      {
        backgroundColor: theme.secondary,
        borderColor: theme.border,
      },
      containerStyle,
    ]}
  >
    {rightSlot}
    <TextInput
      placeholderTextColor={theme.mutedFg}
      textAlign="right"
      style={[
        styles.input,
        {
          color: theme.fg,
          fontFamily: FONT_FAMILY.regular,
        },
        style,
      ]}
      {...rest}
    />
    {leftSlot}
  </View>
);

interface ShadSheetHeaderProps {
  theme: AppTheme;
  title: string;
  subtitle?: string;
  onClose: () => void;
  leftAction?: React.ReactNode;
}

export const ShadSheetHeader: React.FC<ShadSheetHeaderProps> = ({
  theme,
  title,
  subtitle,
  onClose,
  leftAction,
}) => (
  <View style={styles.sheetHeaderWrap}>
    <View style={[styles.dragHandle, { backgroundColor: theme.muted }]} />
    <View style={[styles.sheetHeaderRow, { borderBottomColor: theme.border }]}>
      <ShadButton
        theme={theme}
        variant="ghost"
        size="icon"
        icon="close"
        iconSize={22}
        onPress={onClose}
        accessibilityLabel="بستن"
      />
      <View style={styles.sheetTitleGroup}>
        <Text
          style={[
            styles.sheetTitle,
            { color: theme.fg, fontFamily: FONT_FAMILY.bold },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[
              styles.sheetSubtitle,
              { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
            ]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={styles.sheetLeftSlot}>{leftAction ?? null}</View>
    </View>
  </View>
);

const styles = StyleSheet.create({
  buttonBase: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fullWidth: {
    width: '100%',
  },
  buttonText: {
    writingDirection: 'rtl',
    includeFontPadding: false,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  inputWrap: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 46,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    writingDirection: 'rtl',
    paddingVertical: 10,
  },
  sheetHeaderWrap: {
    paddingTop: 10,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 8,
  },
  sheetHeaderRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitleGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
  },
  sheetTitle: {
    width: '100%',
    fontSize: 16.5,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  sheetSubtitle: {
    width: '100%',
    fontSize: 12.5,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  sheetLeftSlot: {
    minWidth: 44,
    alignItems: 'flex-start',
  },
});
