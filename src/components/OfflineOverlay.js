import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { RefreshCw, WifiOff } from './ui/Icons';
import { useTheme } from '../context/ThemeContext';
import { useNetworkStore } from '../store/networkStore';
import { useDashboardStore } from '../store/dashboardStore';
import { useAuthStore } from '../store/authStore';
import { appConfig } from '../constants/appConfig';
import { RADII } from '../constants/theme';
import { haptics } from '../utils/haptics';

/**
 * Full-screen native Network Connection Lost page rendered inside a top-level Modal
 * so it covers the entire screen (including tabs, headers, and open sheets).
 */
export function OfflineOverlay() {
  const { theme } = useTheme();
  const { colors, shadow } = theme;

  const isOffline = useNetworkStore((s) => s.isOffline);
  const serverUnreachable = useNetworkStore((s) => s.serverUnreachable);
  const setIsOffline = useNetworkStore((s) => s.setIsOffline);
  const setServerUnreachable = useNetworkStore((s) => s.setServerUnreachable);
  const clearNetworkAlert = useNetworkStore((s) => s.clearNetworkAlert);

  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const applyState = (state) => {
      const offline =
        state.isConnected === false || state.isInternetReachable === false;
      setIsOffline(offline);
    };

    NetInfo.fetch().then(applyState).catch(() => {});
    const unsubscribe = NetInfo.addEventListener(applyState);
    return () => unsubscribe();
  }, [setIsOffline]);

  const visible = isOffline || serverUnreachable;

  const handleRetry = async () => {
    if (checking) return;
    haptics.light();
    setChecking(true);
    try {
      const state = await NetInfo.fetch();
      const offline =
        state.isConnected === false || state.isInternetReachable === false;
      if (offline) {
        setIsOffline(true);
        haptics.error();
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        await fetch(appConfig.API_BASE_URL, {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        clearTimeout(timeout);
        haptics.success();
        clearNetworkAlert();
        if (useAuthStore.getState().currentUser?.id) {
          useDashboardStore.getState().fetchSummary({ refresh: true });
        }
      } catch {
        clearTimeout(timeout);
        setIsOffline(false);
        setServerUnreachable(true);
        haptics.error();
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {}}
    >
      <SafeAreaView
        style={[styles.fullScreen, { backgroundColor: colors.bg }]}
        edges={['top', 'bottom']}
      >
        <View style={styles.centerWrap}>
          <View
            style={[
              styles.outerRing,
              {
                backgroundColor: colors.dangerSoft,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.iconCircle,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.danger,
                },
                shadow.card,
              ]}
            >
              <WifiOff size={46} color={colors.danger} />
            </View>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>
            Network Connection Lost
          </Text>

          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {isOffline
              ? 'No Wi-Fi or mobile internet connection detected. Please check your network settings and try again.'
              : `Cannot reach the ${appConfig.APP_NAME} server right now. Check your Wi-Fi connection and tap Retry.`}
          </Text>

          <Pressable
            onPress={handleRetry}
            disabled={checking}
            style={({ pressed }) => [
              styles.retryBtn,
              {
                backgroundColor: colors.primary,
                opacity: checking ? 0.7 : pressed ? 0.88 : 1,
              },
            ]}
          >
            {checking ? (
              <ActivityIndicator size="small" color={colors.primaryContrast} />
            ) : (
              <RefreshCw size={18} color={colors.primaryContrast} />
            )}
            <Text style={[styles.retryText, { color: colors.primaryContrast }]}>
              {checking ? 'Retrying...' : 'Retry'}
            </Text>
          </Pressable>

          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Waiting for connection to restore automatically...
          </Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  outerRing: {
    width: 124,
    height: 124,
    borderRadius: 62,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  iconCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
    maxWidth: 320,
    fontWeight: '500',
  },
  retryBtn: {
    marginTop: 28,
    minWidth: 200,
    height: 50,
    paddingHorizontal: 28,
    borderRadius: RADII.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  retryText: {
    fontSize: 15,
    fontWeight: '800',
  },
  hint: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 18,
    fontWeight: '500',
  },
});
