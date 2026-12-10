import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CircleExclamationPoint, ArrowRight, Eye, EyeOff, Lock, User } from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useAuthStore } from '../src/store/authStore';
import { appConfig } from '../src/constants/appConfig';
import { AppInput } from '../src/components/ui/AppInput';
import { AppButton } from '../src/components/ui/AppButton';
import { ThemeTogglePill } from '../src/components/ui/ThemeTogglePill';
import { RADII } from '../src/constants/theme';
import { haptics } from '../src/utils/haptics';

export default function LoginScreen() {
  const { theme } = useTheme();
  const { colors, shadow } = theme;
  const login = useAuthStore((s) => s.login);
  const isLoading = useAuthStore((s) => s.isLoading);
  const storeError = useAuthStore((s) => s.error);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const canSubmit = username.trim().length > 0 && password.length > 0 && !isLoading;

  const handleLogin = async () => {
    if (!canSubmit) return;
    const result = await login(username, password, rememberMe);
    if (result.ok) {
      haptics.success();
    } else {
      haptics.error();
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Atmospheric AK Brand Header */}
          <LinearGradient
            colors={colors.heroGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroHeader}
          >
            {/* Subtle decorative glow rings */}
            <View style={styles.glowOrbOne} />
            <View style={styles.glowOrbTwo} />

            <SafeAreaView edges={['top']} style={styles.heroSafe}>
              <View style={styles.topRow}>
                <View style={styles.envPill}>
                  <View style={[styles.liveDot, { backgroundColor: colors.heroAccent }]} />
                  <Text style={styles.envPillText}>AK Mobile POS</Text>
                </View>
                <ThemeTogglePill
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    borderColor: 'rgba(255,255,255,0.24)',
                  }}
                />
              </View>

              <View style={styles.brandBlock}>
                <View style={styles.logoFrame}>
                  <Image
                    source={require('../assets/ak-logo.png')}
                    style={styles.logoImg}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.brandName}>{appConfig.APP_NAME}</Text>
                <Text style={styles.brandSubtitle}>{appConfig.APP_SUBTITLE}</Text>
              </View>
            </SafeAreaView>
          </LinearGradient>

          {/* Elevated Overlapping Credential Sheet */}
          <View style={styles.sheetOuter}>
            <View
              style={[
                styles.sheetCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
                shadow.card,
              ]}
            >
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Welcome back</Text>
              <Text style={[styles.sheetSub, { color: colors.textSecondary }]}>
                Sign in with your AK staff or owner username
              </Text>

              {storeError ? (
                <View
                  style={[
                    styles.errorBox,
                    { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
                  ]}
                >
                  <CircleExclamationPoint size={18} color={colors.danger} style={{ marginTop: 1 }} />
                  <Text style={[styles.errorText, { color: colors.danger }]}>
                    {storeError}
                  </Text>
                </View>
              ) : null}

              <AppInput
                label="Username"
                value={username}
                onChangeText={setUsername}
                placeholder="Enter username (e.g. shafi)"
                leftIcon={<User size={18} color={colors.textMuted} />}
                returnKeyType="next"
              />

              <AppInput
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Enter password"
                secureTextEntry={!showPassword}
                leftIcon={<Lock size={18} color={colors.textMuted} />}
                rightElement={
                  <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={10}>
                    {showPassword ? (
                      <EyeOff size={18} color={colors.textMuted} />
                    ) : (
                      <Eye size={18} color={colors.textMuted} />
                    )}
                  </Pressable>
                }
                returnKeyType="go"
                onSubmitEditing={handleLogin}
              />

              <View style={styles.rememberRow}>
                <View>
                  <Text style={[styles.rememberTitle, { color: colors.text }]}>
                    Remember me
                  </Text>
                  <Text style={[styles.rememberHint, { color: colors.textMuted }]}>
                    Keep session securely on this phone
                  </Text>
                </View>
                <Switch
                  value={rememberMe}
                  onValueChange={(val) => {
                    haptics.light();
                    setRememberMe(val);
                  }}
                  trackColor={{ false: colors.borderStrong, true: colors.primary }}
                  thumbColor="#ffffff"
                />
              </View>

              <AppButton
                label="Sign In"
                onPress={handleLogin}
                disabled={!canSubmit}
                loading={isLoading}
                icon={
                  <ArrowRight
                    size={18}
                    color={canSubmit ? colors.primaryText : colors.textMuted}
                  />
                }
                style={{ marginTop: 10 }}
              />
            </View>

            <Text style={[styles.footerNote, { color: colors.textMuted }]}>
              Connected to {appConfig.API_BASE_URL.replace(/^https?:\/\//, '').replace(/\/api\/v1\/$/, '')}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 32,
  },
  heroHeader: {
    paddingBottom: 56,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
  },
  glowOrbOne: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: 'rgba(74, 222, 128, 0.14)',
    top: -60,
    right: -50,
  },
  glowOrbTwo: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    bottom: -40,
    left: -40,
  },
  heroSafe: {
    paddingHorizontal: 22,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  envPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  envPillText: {
    color: '#ecfdf5',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  brandBlock: {
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 8,
  },
  logoFrame: {
    width: 78,
    height: 78,
    borderRadius: 24,
    backgroundColor: 'rgba(9, 13, 22, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(134, 239, 172, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoImg: {
    width: 52,
    height: 52,
  },
  brandName: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  brandSubtitle: {
    color: 'rgba(240, 253, 244, 0.82)',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
    letterSpacing: 0.4,
  },
  sheetOuter: {
    paddingHorizontal: 20,
    marginTop: -34,
  },
  sheetCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 22,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sheetSub: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 20,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 12,
  },
  rememberTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rememberHint: {
    fontSize: 12,
    marginTop: 1,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 11,
    marginTop: 18,
    fontWeight: '500',
  },
});
