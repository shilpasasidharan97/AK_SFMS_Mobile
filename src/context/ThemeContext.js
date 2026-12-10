import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DARK_THEME, LIGHT_THEME } from '../constants/theme';
import { haptics } from '../utils/haptics';

const STORAGE_KEY = 'ak_mobile_theme_mode';

const ThemeContext = createContext({
  theme: DARK_THEME,
  isDark: true,
  mode: 'dark',
  setMode: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState('dark');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (active && (saved === 'dark' || saved === 'light' || saved === 'system')) {
          setModeState(saved);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setMode = (nextMode) => {
    haptics.light();
    setModeState(nextMode);
    AsyncStorage.setItem(STORAGE_KEY, nextMode).catch(() => {});
  };

  const resolvedDark = mode === 'system' ? systemScheme !== 'light' : mode === 'dark';

  const toggleTheme = () => {
    setMode(resolvedDark ? 'light' : 'dark');
  };

  const value = useMemo(
    () => ({
      theme: resolvedDark ? DARK_THEME : LIGHT_THEME,
      isDark: resolvedDark,
      mode,
      setMode,
      toggleTheme,
    }),
    [resolvedDark, mode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
