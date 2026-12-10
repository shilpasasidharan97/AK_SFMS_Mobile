import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Moon, Sun } from './Icons';
import { useTheme } from '../../context/ThemeContext';
import { RADII } from '../../constants/theme';

export function ThemeTogglePill({ style }) {
  const { theme, isDark, toggleTheme } = useTheme();
  const { colors } = theme;

  return (
    <Pressable
      onPress={toggleTheme}
      accessibilityLabel="Switch light or dark theme"
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {isDark ? (
        <Sun size={18} color={colors.warning} />
      ) : (
        <Moon size={18} color={colors.text} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: 40,
    height: 40,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
