import { useColorScheme } from 'nativewind';
import * as React from 'react';
import { View } from 'react-native';

import type { ThemeId } from '@/types';
import { HIGH_CONTRAST_VARS, THEME, type ThemeColors } from './theme';

type ThemeContextValue = {
  themeId: ThemeId;
  colors: ThemeColors;
  isDark: boolean;
  isHighContrast: boolean;
};

const ThemeContext = React.createContext<ThemeContextValue>({
  themeId: 'oled',
  colors: THEME.oled,
  isDark: true,
  isHighContrast: false,
});

export function NavaThemeProvider({
  themeId,
  children,
}: {
  themeId: ThemeId;
  children: React.ReactNode;
}) {
  const { setColorScheme } = useColorScheme();
  const colors = THEME[themeId] ?? THEME.oled;

  React.useEffect(() => {
    setColorScheme(colors.colorScheme);
  }, [colors.colorScheme, setColorScheme]);

  const value = React.useMemo<ThemeContextValue>(
    () => ({
      themeId,
      colors,
      isDark: colors.colorScheme === 'dark',
      isHighContrast: themeId === 'high-contrast-yellow',
    }),
    [themeId, colors],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View
        className="flex-1 bg-background"
        style={themeId === 'high-contrast-yellow' ? HIGH_CONTRAST_VARS : undefined}
      >
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useThemeColors(): ThemeColors {
  return React.useContext(ThemeContext).colors;
}

export function useNavaTheme(): ThemeContextValue {
  return React.useContext(ThemeContext);
}
