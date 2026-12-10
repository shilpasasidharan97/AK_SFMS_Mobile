import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { CalendarDays, ChevronDown } from './Icons';
import { BottomSheetModal } from './BottomSheetModal';
import { AppButton } from './AppButton';
import { useTheme } from '../../context/ThemeContext';
import { RADII } from '../../constants/theme';
import { formatLocalDateStr, formatReadableDate } from '../../utils/dateUtils';
import { haptics } from '../../utils/haptics';

const parseIsoToDate = (iso) => {
  if (!iso || typeof iso !== 'string') return new Date();
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date();
  return new Date(parts[0], parts[1] - 1, parts[2]);
};

export function DatePickerField({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  disableFuture = true,
  disabled = false,
  style,
}) {
  const { theme, isDark } = useTheme();
  const { colors } = theme;
  const [open, setOpen] = useState(false);
  const [iosDraft, setIosDraft] = useState(() => parseIsoToDate(value));

  const maxDate = disableFuture ? new Date() : undefined;

  const handleOpen = () => {
    if (disabled) return;
    haptics.light();
    setIosDraft(parseIsoToDate(value));
    setOpen(true);
  };

  const handleAndroidChange = (event, selectedDate) => {
    setOpen(false);
    if (event.type === 'set' && selectedDate) {
      haptics.light();
      onChange?.(formatLocalDateStr(selectedDate));
    }
  };

  const handleIosConfirm = () => {
    haptics.light();
    onChange?.(formatLocalDateStr(iosDraft));
    setOpen(false);
  };

  return (
    <View style={[styles.wrapper, style]}>
      {label ? (
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      ) : null}

      <Pressable
        onPress={handleOpen}
        disabled={disabled}
        style={({ pressed }) => [
          styles.field,
          {
            backgroundColor: disabled ? colors.bg : colors.surfaceAlt,
            borderColor: open ? colors.primary : colors.border,
            opacity: disabled ? 0.65 : pressed ? 0.85 : 1,
          },
        ]}
      >
        <CalendarDays size={18} color={value ? colors.primary : colors.textMuted} />
        <Text
          style={[
            styles.valueText,
            { color: value ? colors.text : colors.textMuted },
          ]}
          numberOfLines={1}
        >
          {value ? formatReadableDate(value) : placeholder}
        </Text>
        {!disabled ? <ChevronDown size={17} color={colors.textMuted} /> : null}
      </Pressable>

      {open && Platform.OS === 'android' ? (
        <DateTimePicker
          value={parseIsoToDate(value)}
          mode="date"
          display="calendar"
          maximumDate={maxDate}
          onChange={handleAndroidChange}
        />
      ) : null}

      {Platform.OS === 'ios' ? (
        <BottomSheetModal
          visible={open}
          onClose={() => setOpen(false)}
          title={label || 'Select Date'}
        >
          <View style={styles.iosPickerWrap}>
            <DateTimePicker
              value={iosDraft}
              mode="date"
              display="spinner"
              maximumDate={maxDate}
              themeVariant={isDark ? 'dark' : 'light'}
              onChange={(_, date) => {
                if (date) setIosDraft(date);
              }}
            />
          </View>
          <AppButton label="Confirm Date" onPress={handleIosConfirm} />
        </BottomSheetModal>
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
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  valueText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  iosPickerWrap: {
    alignItems: 'center',
    marginBottom: 12,
  },
});
