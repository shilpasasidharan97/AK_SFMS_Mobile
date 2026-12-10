import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { RADII } from '../../constants/theme';
import { haptics } from '../../utils/haptics';

export function SegmentControl({ options = [], value, onChange, style }) {
  const { theme } = useTheme();
  const { colors } = theme;

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        style,
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={String(opt.value)}
            onPress={() => {
              if (!active) {
                haptics.light();
                onChange?.(opt.value);
              }
            }}
            style={[
              styles.item,
              active ? { backgroundColor: colors.primary } : null,
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: active ? colors.primaryText : colors.textSecondary },
              ]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 4,
  },
  item: {
    flex: 1,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
});
