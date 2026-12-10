import { create } from 'zustand';
import client from '../api/client';
import { extractApiError } from './authStore';

export const useNotificationStore = create((set, get) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,
  error: null,
  hasInitialized: false,
  lastSeenLatestId: null,
  liveBanner: null,
  pushToken: null,

  dismissBanner: () => set({ liveBanner: null }),

  registerPushToken: async (token, platform = 'android', deviceName = '') => {
    if (!token) return false;
    set({ pushToken: token });
    try {
      await client.post('notifications/register-device/', {
        token,
        platform,
        device_name: deviceName,
      });
      return true;
    } catch {
      return false;
    }
  },

  unregisterPushToken: async () => {
    const token = get().pushToken;
    set({ pushToken: null });
    if (!token) return;
    try {
      await client.post('notifications/unregister-device/', { token });
    } catch {
      // Best-effort cleanup on sign out
    }
  },

  fetchUnreadCount: async () => {
    try {
      const res = await client.get('notifications/unread-count/');
      const count = Number(res.data?.unread_count || 0);
      const latest = res.data?.latest || null;
      const { hasInitialized, lastSeenLatestId } = get();

      const isNewArrival =
        hasInitialized &&
        Boolean(latest?.id) &&
        latest.id !== lastSeenLatestId;

      set({
        unreadCount: count,
        hasInitialized: true,
        lastSeenLatestId: latest?.id || lastSeenLatestId,
        ...(isNewArrival ? { liveBanner: latest } : {}),
      });

      if (isNewArrival) {
        // Keep full notification list synced immediately in background
        get().fetchNotifications({ silent: true });
      }
      return { count, isNewArrival, latest };
    } catch {
      return { count: get().unreadCount, isNewArrival: false, latest: null };
    }
  },

  fetchNotifications: async ({ unreadOnly = false, limit = 100, silent = false } = {}) => {
    if (!silent) set({ loading: true, error: null });
    try {
      const res = await client.get('notifications/', {
        params: {
          limit,
          ...(unreadOnly ? { unread_only: 'true' } : {}),
        },
      });
      const list = res.data?.results || [];
      const firstUnread = list.find((n) => !n.is_read);
      const { hasInitialized, lastSeenLatestId } = get();
      const isNewFromList =
        hasInitialized &&
        Boolean(firstUnread?.id) &&
        firstUnread.id !== lastSeenLatestId;

      set({
        notifications: list,
        unreadCount: Number(res.data?.unread_count || 0),
        loading: false,
        hasInitialized: true,
        ...(firstUnread?.id ? { lastSeenLatestId: firstUnread.id } : {}),
        ...(isNewFromList ? { liveBanner: firstUnread } : {}),
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load notifications.');
      set({ loading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  markAsRead: async (receiptId) => {
    const prev = get().notifications;
    const item = prev.find((n) => n.id === receiptId);
    const currentBanner = get().liveBanner;
    if (item && !item.is_read) {
      set({
        notifications: prev.map((n) =>
          n.id === receiptId
            ? { ...n, is_read: true, read_at: new Date().toISOString() }
            : n
        ),
        unreadCount: Math.max(0, get().unreadCount - 1),
        ...(currentBanner?.id === receiptId ? { liveBanner: null } : {}),
      });
    } else if (currentBanner?.id === receiptId) {
      set({ liveBanner: null });
    }
    try {
      const res = await client.post(`notifications/${receiptId}/mark-read/`);
      if (typeof res.data?.unread_count === 'number') {
        set({ unreadCount: res.data.unread_count });
      }
    } catch {
      get().fetchNotifications({ silent: true });
    }
  },

  markAllAsRead: async () => {
    const now = new Date().toISOString();
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.is_read ? n : { ...n, is_read: true, read_at: now }
      ),
      unreadCount: 0,
      liveBanner: null,
    }));
    try {
      await client.post('notifications/mark-all-read/');
    } catch {
      get().fetchNotifications({ silent: true });
    }
  },

  reset: () =>
    set({
      notifications: [],
      unreadCount: 0,
      loading: false,
      error: null,
      hasInitialized: false,
      lastSeenLatestId: null,
      liveBanner: null,
      pushToken: null,
    }),
}));
