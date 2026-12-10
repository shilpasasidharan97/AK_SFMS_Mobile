import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Eye, EyeOff, Lock, ShieldCheck } from './ui/Icons';
import { BottomSheetModal } from './ui/BottomSheetModal';
import { AppInput } from './ui/AppInput';
import { AppButton } from './ui/AppButton';
import { useTheme } from '../context/ThemeContext';
import { useAuthStore } from '../store/authStore';
import { haptics } from '../utils/haptics';
import { RADII } from '../constants/theme';

export function ChangePasswordSheet({ visible, onClose }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const changePassword = useAuthStore((s) => s.changePassword);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const resetForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    setSuccess(false);
  };

  const handleClose = () => {
    resetForm();
    onClose?.();
  };

  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
  const canSubmit =
    currentPassword.trim().length > 0 &&
    newPassword.trim().length >= 6 &&
    confirmPassword === newPassword &&
    !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    const res = await changePassword(currentPassword, newPassword);
    setSubmitting(false);
    if (res.ok) {
      haptics.success();
      setSuccess(true);
      setTimeout(() => {
        handleClose();
      }, 900);
    } else {
      haptics.error();
      setError(res.error);
    }
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={handleClose}
      title="Change Password"
      subtitle="Update your AK account password securely"
    >
      {success ? (
        <View style={[styles.successBox, { backgroundColor: colors.successSoft }]}>
          <ShieldCheck size={28} color={colors.success} />
          <Text style={[styles.successTitle, { color: colors.success }]}>
            Password updated!
          </Text>
        </View>
      ) : (
        <>
          {error ? (
            <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
              <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
            </View>
          ) : null}

          <AppInput
            label="Current Password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Enter current password"
            secureTextEntry={!showCurrent}
            leftIcon={<Lock size={18} color={colors.textMuted} />}
            rightElement={
              <Pressable onPress={() => setShowCurrent((v) => !v)} hitSlop={8}>
                {showCurrent ? (
                  <EyeOff size={18} color={colors.textMuted} />
                ) : (
                  <Eye size={18} color={colors.textMuted} />
                )}
              </Pressable>
            }
          />

          <AppInput
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Minimum 6 characters"
            secureTextEntry={!showNew}
            leftIcon={<Lock size={18} color={colors.textMuted} />}
            rightElement={
              <Pressable onPress={() => setShowNew((v) => !v)} hitSlop={8}>
                {showNew ? (
                  <EyeOff size={18} color={colors.textMuted} />
                ) : (
                  <Eye size={18} color={colors.textMuted} />
                )}
              </Pressable>
            }
          />

          <AppInput
            label="Confirm New Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter new password"
            secureTextEntry={!showNew}
            leftIcon={<Lock size={18} color={colors.textMuted} />}
            error={mismatch ? 'Passwords do not match' : null}
          />

          <AppButton
            label="Update Password"
            onPress={handleSubmit}
            disabled={!canSubmit}
            loading={submitting}
            style={{ marginTop: 6 }}
          />
        </>
      )}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  errorBanner: {
    borderRadius: RADII.sm,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  successBox: {
    borderRadius: RADII.md,
    paddingVertical: 26,
    alignItems: 'center',
    gap: 8,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
});
