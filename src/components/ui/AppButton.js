import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { RADII } from '../../constants/theme';
import { haptics } from '../../utils/haptics';

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon = null,
  style,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const isDisabled = disabled || loading;

  const getBg = (pressed) => {
    if (isDisabled) return colors.surfaceAlt;
    if (variant === 'primary') return pressed ? colors.primaryPressed : colors.primary;
    if (variant === 'danger') return pressed ? '#be123c' : colors.danger;
    if (variant === 'secondary') return pressed ? colors.border : colors.surfaceAlt;
    return pressed ? colors.primarySoft : 'transparent';
  };

  const getTextColor = () => {
    if (isDisabled) return colors.textMuted;
    if (variant === 'primary') return colors.primaryText;
    if (variant === 'danger') return '#ffffff';
    if (variant === 'ghost') return colors.primary;
    return colors.text;
  };

  const handlePress = () => {
    if (isDisabled) return;
    haptics.light();
    onPress?.();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: getBg(pressed),
          borderColor:
            variant === 'secondary'
              ? colors.border
              : variant === 'ghost'
                ? colors.primaryBorder
                : 'transparent',
          borderWidth: variant === 'secondary' || variant === 'ghost' ? 1 : 0,
          opacity: pressed && !isDisabled ? 0.94 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={getTextColor()} size="small" />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text style={[styles.label, { color: getTextColor() }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
