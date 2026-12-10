import { colorScheme } from 'nativewind';
import * as React from 'react';
import { Platform, StatusBar as RNStatusBar, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ThemeId } from '@/types';
import { THEME, type ThemeColors } from './theme';

type ThemeContextValue = {
  themeId: ThemeId;
  colors: ThemeColors;
  isDark: boolean;
};

const ThemeContext = React.createContext<ThemeContextValue>({
  themeId: 'oled',
  colors: THEME.oled,
  isDark: true,
});

export function NavaThemeProvider({
  themeId,
  children,
}: {
  themeId: ThemeId;
  children: React.ReactNode;
}) {
  const colors = THEME[themeId] ?? THEME.oled;

  React.useEffect(() => {
    colorScheme.set(colors.colorScheme);
  }, [colors.colorScheme]);

  const value = React.useMemo<ThemeContextValue>(
    () => ({
      themeId,
      colors,
      isDark: colors.colorScheme === 'dark',
    }),
    [themeId, colors],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View className="flex-1 bg-background">{children}</View>
    </ThemeContext.Provider>
  );
}

export function useThemeColors(): ThemeColors {
  return React.useContext(ThemeContext).colors;
}

export function useNavaTheme(): ThemeContextValue {
  return React.useContext(ThemeContext);
}

/**
 * Reliable safe-area insets on Android edge-to-edge + Fabric, falling back to
 * Android's native StatusBar.currentHeight so headers never collide with battery/clock.
 */
export function useSafePadding() {
  const insets = useSafeAreaInsets();
  const androidStatusBar =
    Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 28) : 0;
  return {
    top: Math.max(insets.top, androidStatusBar),
    bottom: Math.max(insets.bottom, 12),
  };
}
