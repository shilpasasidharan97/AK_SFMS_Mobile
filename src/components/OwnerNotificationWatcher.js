import React, { useEffect, useRef } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAudioPlayer } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Bell, X } from './ui/Icons';
import { useTheme } from '../context/ThemeContext';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';
import { RADII } from '../constants/theme';
import { haptics } from '../utils/haptics';

const CHIME_SOURCE = require('../../assets/sounds/notify.wav');
const ANDROID_CHANNEL_ID = 'ak-owner-alerts';

// Ensure OS notification bar banners + heads-up + sound display even when app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    priority: Notifications.AndroidNotificationPriority.MAX,
  }),
});

async function ensureNotificationChannelAndPermission() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'AK Finance Owner Alerts',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 150, 250],
        lightColor: '#22c55e',
        sound: 'default',
        enableVibrate: true,
        showBadge: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const req = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true },
      });
      finalStatus = req.status;
    }
    return finalStatus === 'granted';
  } catch {
    return false;
  }
}

async function setupOwnerPushAndChannel(registerPushToken) {
  try {
    const granted = await ensureNotificationChannelAndPermission();
    if (!granted) return;

    // Remote Expo Push Token (delivers OS bar alerts even when app is closed on EAS builds).
    // Safely skipped in Expo Go Android where remote push tokens require a standalone/dev build.
    if (!Device.isDevice) return;
    if (Constants.appOwnership === 'expo' && Platform.OS === 'android') return;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      Constants.easConfig?.projectId;
    if (!projectId) return;

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenRes?.data;
    if (token) {
      await registerPushToken(
        token,
        Platform.OS === 'ios' ? 'ios' : 'android',
        Device.modelName || Device.deviceName || ''
      );
    }
  } catch {
    // Never crash UI if push token retrieval is unavailable on current build environment
  }
}

/**
 * Global Owner-Only live notification watcher mounted at root.
 * - Registers Android MAX-importance sound channel & Expo Push Token (for closed-app OS push)
 * - Polls every 5 seconds on every screen, plays chime + haptic + posts OS status-bar notification
 * - Tapping either the floating banner or an OS notification opens `/notifications` expanded in-place
 */
export function OwnerNotificationWatcher() {
  const { theme } = useTheme();
  const { colors, shadow } = theme;
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';

  const liveBanner = useNotificationStore((s) => s.liveBanner);
  const fetchUnreadCount = useNotificationStore((s) => s.fetchUnreadCount);
  const markAsRead = useNotificationStore((s) => s.markAsRead);
  const dismissBanner = useNotificationStore((s) => s.dismissBanner);
  const registerPushToken = useNotificationStore((s) => s.registerPushToken);
  const reset = useNotificationStore((s) => s.reset);

  const player = useAudioPlayer(CHIME_SOURCE);
  const lastChimedIdRef = useRef(null);

  // Register push token + OS notification channel & handle OS notification taps (even cold-start)
  useEffect(() => {
    if (!user?.id || !isOwner) return;

    setupOwnerPushAndChannel(registerPushToken);

    const openFromOsPayload = (response) => {
      const data = response?.notification?.request?.content?.data || {};
      const receiptId = data.receiptId || data.notification_id || '';
      if (receiptId) {
        router.push({ pathname: '/notifications', params: { expand: String(receiptId) } });
      } else {
        router.push('/notifications');
      }
    };

    const responseSub = Notifications.addNotificationResponseReceivedListener(openFromOsPayload);

    Notifications.getLastNotificationResponseAsync()
      .then((last) => {
        if (last?.notification?.request?.content?.data?.module) {
          openFromOsPayload(last);
        }
      })
      .catch(() => {});

    return () => {
      responseSub?.remove?.();
    };
  }, [user?.id, isOwner, registerPushToken, router]);

  // Global 5-second polling across ALL screens when logged in as OWNER
  useEffect(() => {
    if (!user?.id || !isOwner) {
      reset();
      lastChimedIdRef.current = null;
      return;
    }

    fetchUnreadCount();

    const interval = setInterval(() => {
      fetchUnreadCount();
    }, 5000);

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        fetchUnreadCount();
      }
    });

    return () => {
      clearInterval(interval);
      sub?.remove?.();
    };
  }, [user?.id, isOwner, fetchUnreadCount, reset]);

  // Play crisp chime + haptic + post OS notification bar alert whenever a new liveBanner arrives
  useEffect(() => {
    if (!isOwner || !liveBanner?.id) return;

    if (lastChimedIdRef.current !== liveBanner.id) {
      lastChimedIdRef.current = liveBanner.id;
      haptics.success();
      try {
        player.seekTo(0);
        player.play();
      } catch {
        // Ignore playback errors on muted/unsupported devices
      }

      // Deliver immediately to the phone's top OS notification bar on our MAX-importance channel
      (async () => {
        const granted = await ensureNotificationChannelAndPermission();
        if (!granted) return;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: liveBanner.title || 'AK Finance Alert',
            body: liveBanner.message || 'New shop activity recorded.',
            sound: 'default',
            priority: Notifications.AndroidNotificationPriority.MAX,
            color: '#22c55e',
            vibrate: [0, 250, 150, 250],
            autoDismiss: true,
            data: {
              receiptId: liveBanner.id,
              notification_id: liveBanner.notification_id,
              module: liveBanner.module,
              action_type: liveBanner.action_type,
            },
          },
          trigger: Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : null,
        });
      })().catch(() => {});
    }

    const timer = setTimeout(() => {
      dismissBanner();
    }, 5500);
    return () => clearTimeout(timer);
  }, [isOwner, liveBanner, player, dismissBanner]);

  if (!isOwner || !liveBanner) return null;

  const handleOpen = async () => {
    haptics.light();
    const target = liveBanner;
    dismissBanner();
    await markAsRead(target.id);
    router.push({ pathname: '/notifications', params: { expand: String(target.id) } });
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlayWrap, { top: Math.max(insets.top, 12) + 6 }]}
    >
      <View
        style={[
          styles.banner,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.primary,
          },
          shadow.card,
        ]}
      >
        <Pressable onPress={handleOpen} style={styles.bannerBody}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
            <Bell size={18} color={colors.primary} />
          </View>
          <View style={styles.textCol}>
            <View style={styles.titleRow}>
              <View style={[styles.liveDot, { backgroundColor: colors.primary }]} />
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {liveBanner.title}
              </Text>
            </View>
            <Text style={[styles.message, { color: colors.textSecondary }]} numberOfLines={2}>
              {liveBanner.message}
            </Text>
            <Text style={[styles.meta, { color: colors.primary }]} numberOfLines={1}>
              By {liveBanner.actor_name} · Tap to view full details
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => {
            haptics.light();
            dismissBanner();
          }}
          hitSlop={10}
          style={[styles.closeBtn, { backgroundColor: colors.surfaceAlt }]}
        >
          <X size={15} color={colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 9999,
    elevation: 16,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    padding: 12,
    gap: 10,
  },
  bannerBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
    flex: 1,
  },
  message: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  meta: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
