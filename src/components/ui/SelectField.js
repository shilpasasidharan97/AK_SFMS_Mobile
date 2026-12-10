import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, ChevronDown, ChevronUp, Search } from './Icons';
import { useTheme } from '../../context/ThemeContext';
import { RADII } from '../../constants/theme';
import { haptics } from '../../utils/haptics';

/**
 * Mobile-native inline expandable SelectField.
 * Avoids nested React Native <Modal> bugs inside BottomSheetModal on iOS & Android.
 */
export function SelectField({
  label,
  value,
  options = [],
  onChange,
  placeholder = 'Tap to choose...',
  searchable = false,
  disabled = false,
  leftIcon = null,
  style,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedOption = useMemo(
    () => options.find((o) => String(o.value) === String(value)),
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        String(o.label || '').toLowerCase().includes(q) ||
        String(o.subtitle || '').toLowerCase().includes(q)
    );
  }, [options, query]);

  const handleToggle = () => {
    if (disabled) return;
    haptics.light();
    setOpen((prev) => {
      if (prev) setQuery('');
      return !prev;
    });
  };

  const handleSelect = (opt) => {
    haptics.light();
    onChange?.(opt.value, opt);
    setQuery('');
    setOpen(false);
  };

  return (
    <View style={[styles.wrapper, style]}>
      {label ? (
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      ) : null}

      <Pressable
        onPress={handleToggle}
        disabled={disabled}
        style={({ pressed }) => [
          styles.field,
          {
            backgroundColor: disabled ? colors.bg : colors.surfaceAlt,
            borderColor: open ? colors.primary : colors.border,
            borderWidth: open ? 1.5 : 1,
            opacity: disabled ? 0.65 : pressed ? 0.85 : 1,
          },
        ]}
      >
        {leftIcon ? <View style={styles.leftSlot}>{leftIcon}</View> : null}
        <Text
          style={[
            styles.valueText,
            { color: selectedOption ? colors.text : colors.textMuted },
          ]}
          numberOfLines={1}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        {open ? (
          <ChevronUp size={18} color={colors.primary} />
        ) : (
          <ChevronDown size={18} color={colors.textMuted} />
        )}
      </Pressable>

      {open ? (
        <View
          style={[
            styles.dropdownPanel,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          {searchable && options.length > 5 ? (
            <View
              style={[
                styles.searchBar,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <Search size={15} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search..."
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>
          ) : null}

          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.optionsScroll}
            contentContainerStyle={styles.optionsContent}
          >
            {filtered.length === 0 ? (
              <Text style={[styles.empty, { color: colors.textMuted }]}>
                No options available.
              </Text>
            ) : (
              filtered.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <Pressable
                    key={String(opt.value)}
                    onPress={() => handleSelect(opt)}
                    style={({ pressed }) => [
                      styles.optionRow,
                      {
                        backgroundColor: isSelected
                          ? colors.primarySoft
                          : colors.surfaceAlt,
                        borderColor: isSelected ? colors.primaryBorder : 'transparent',
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.optionLabel,
                          { color: isSelected ? colors.primary : colors.text },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {opt.subtitle ? (
                        <Text style={[styles.optionSub, { color: colors.textSecondary }]}>
                          {opt.subtitle}
                        </Text>
                      ) : null}
                    </View>
                    {isSelected ? <Check size={17} color={colors.primary} /> : null}
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 7,
  },
  field: {
    minHeight: 52,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  leftSlot: {
    marginRight: 10,
  },
  valueText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  dropdownPanel: {
    marginTop: 6,
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  optionsScroll: {
    maxHeight: 220,
  },
  optionsContent: {
    gap: 6,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: RADII.sm,
    borderWidth: 1,
    gap: 10,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  optionSub: {
    fontSize: 11,
    marginTop: 2,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 14,
    fontSize: 13,
  },
});
