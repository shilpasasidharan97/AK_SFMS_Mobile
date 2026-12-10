import { create } from 'zustand';
import client, { setUnauthorizedHandler } from '../api/client';
import { authStorage } from '../utils/authStorage';
import { appConfig } from '../constants/appConfig';

export const extractApiError = (err, fallback) => {
  if (!err?.response) {
    return `Cannot reach AK server (${appConfig.API_BASE_URL}). Check Wi-Fi and verify Django is running with 0.0.0.0:8000.`;
  }
  const data = err.response.data;
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  if (Array.isArray(data.non_field_errors) && data.non_field_errors.length > 0) {
    return data.non_field_errors[0];
  }
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    return Array.isArray(val) ? val[0] : String(val);
  }
  return fallback;
};

export const useAuthStore = create((set, get) => {
  setUnauthorizedHandler(() => {
    set({ currentUser: null, error: null });
  });

  return {
    currentUser: null,
    isHydrated: false,
    isLoading: false,
    error: null,

    hydrateSession: async () => {
      const { user, access } = await authStorage.hydrate();
      set({
        currentUser: user && access ? user : null,
        isHydrated: true,
      });
      if (user && access) {
        get().refreshCurrentUser();
      }
    },

    login: async (username, password, rememberMe = true) => {
      set({ isLoading: true, error: null });
      try {
        const response = await client.post('auth/login/', {
          username: username.trim(),
          password,
        });
        const { access, refresh, user } = response.data;
        await authStorage.setSession(access, refresh, user, Boolean(rememberMe));
        set({ currentUser: user, isLoading: false, error: null });
        return { ok: true, user };
      } catch (err) {
        const msg = extractApiError(err, 'Invalid username or password.');
        set({ isLoading: false, error: msg });
        return { ok: false, error: msg };
      }
    },

    refreshCurrentUser: async () => {
      if (!authStorage.getAccessToken()) return null;
      try {
        const response = await client.get('auth/me/');
        const fresh = response.data;
        await authStorage.updateUser(fresh);
        set({ currentUser: fresh });
        return fresh;
      } catch {
        return null;
      }
    },

    changePassword: async (currentPassword, newPassword) => {
      try {
        await client.post('auth/change-password/', {
          current_password: currentPassword,
          new_password: newPassword,
        });
        const prev = get().currentUser;
        if (prev) {
          const updated = { ...prev, is_first_login: false };
          await authStorage.updateUser(updated);
          set({ currentUser: updated });
        }
        return { ok: true };
      } catch (err) {
        const msg = extractApiError(err, 'Unable to update password.');
        return { ok: false, error: msg };
      }
    },

    logout: async () => {
      await authStorage.clearSession();
      set({ currentUser: null, error: null });
    },
  };
});
