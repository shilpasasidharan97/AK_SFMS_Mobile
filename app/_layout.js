import React, { useEffect } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { useAuthStore } from '../src/store/authStore';
import { appConfig } from '../src/constants/appConfig';
import { OwnerNotificationWatcher } from '../src/components/OwnerNotificationWatcher';
import { OfflineOverlay } from '../src/components/OfflineOverlay';

export function ErrorBoundary({ error, retry }) {
  return (
    <View style={styles.errorRoot}>
      <Text style={styles.errorHeading}>Something went wrong</Text>
      <Text style={styles.errorMessage}>{error?.message || 'Unexpected app error.'}</Text>
      <Pressable onPress={retry} style={styles.errorBtn}>
        <Text style={styles.errorBtnText}>Try Again</Text>
      </Pressable>
    </View>
  );
}

function RootNavigator() {
  const { theme, isDark } = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();

  const currentUser = useAuthStore((s) => s.currentUser);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const hydrateSession = useAuthStore((s) => s.hydrateSession);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    if (!isHydrated || !rootNavigationState?.key) return;
    const inLogin = segments[0] === 'login';
    if (!currentUser && !inLogin) {
      router.replace('/login');
    } else if (currentUser && inLogin) {
      router.replace('/(tabs)');
    }
  }, [currentUser, isHydrated, rootNavigationState?.key, segments, router]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="cashflow" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="customer/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="vendor/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="staff" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="staff/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="attendance" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="salary" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="notes" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="reports" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
      </Stack>

      <OwnerNotificationWatcher />
      <OfflineOverlay />

      {!isHydrated ? (
        <View style={[styles.bootOverlay, { backgroundColor: colors.bg }]}>
          <View
            style={[
              styles.logoWrap,
              { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
            ]}
          >
            <Image
              source={require('../assets/ak-logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={[styles.bootTitle, { color: colors.text }]}>{appConfig.APP_NAME}</Text>
          <ActivityIndicator color={colors.primary} style={{ marginTop: 18 }} />
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bootOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  logoWrap: {
    width: 82,
    height: 82,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  logo: {
    width: 56,
    height: 56,
  },
  bootTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  errorRoot: {
    flex: 1,
    backgroundColor: '#090d16',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorHeading: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 10,
  },
  errorMessage: {
    color: '#fca5a5',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 19,
  },
  errorBtn: {
    backgroundColor: '#22c55e',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
  },
  errorBtnText: {
    color: '#052e16',
    fontSize: 14,
    fontWeight: '800',
  },
});
