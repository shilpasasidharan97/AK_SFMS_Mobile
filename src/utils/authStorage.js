import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  ACCESS: 'ak_access_token',
  REFRESH: 'ak_refresh_token',
  USER: 'ak_current_user',
  REMEMBER: 'ak_remember_me',
};

const useSecure = Platform.OS === 'ios' || Platform.OS === 'android';

const writeItem = async (key, value) => {
  if (useSecure) {
    await SecureStore.setItemAsync(key, value);
  } else {
    await AsyncStorage.setItem(key, value);
  }
};

const readItem = async (key) => {
  if (useSecure) {
    return SecureStore.getItemAsync(key);
  }
  return AsyncStorage.getItem(key);
};

const deleteItem = async (key) => {
  if (useSecure) {
    await SecureStore.deleteItemAsync(key);
  } else {
    await AsyncStorage.removeItem(key);
  }
};

let memorySession = {
  access: null,
  refresh: null,
  user: null,
  rememberMe: false,
};

export const authStorage = {
  hydrate: async () => {
    try {
      const [access, refresh, userRaw, remember] = await Promise.all([
        readItem(KEYS.ACCESS),
        readItem(KEYS.REFRESH),
        readItem(KEYS.USER),
        readItem(KEYS.REMEMBER),
      ]);
      if (access && userRaw && remember === '1') {
        const user = JSON.parse(userRaw);
        memorySession = { access, refresh, user, rememberMe: true };
        return { access, refresh, user };
      }
    } catch {
      // Ignore corrupt storage
    }
    memorySession = { access: null, refresh: null, user: null, rememberMe: false };
    return { access: null, refresh: null, user: null };
  },

  getAccessToken: () => memorySession.access,
  getRefreshToken: () => memorySession.refresh,
  getUser: () => memorySession.user,

  setSession: async (access, refresh, user, rememberMe = true) => {
    memorySession = { access, refresh, user, rememberMe: Boolean(rememberMe) };
    try {
      if (rememberMe) {
        await Promise.all([
          writeItem(KEYS.ACCESS, access),
          refresh ? writeItem(KEYS.REFRESH, refresh) : deleteItem(KEYS.REFRESH),
          writeItem(KEYS.USER, JSON.stringify(user)),
          writeItem(KEYS.REMEMBER, '1'),
        ]);
      } else {
        await Promise.all([
          deleteItem(KEYS.ACCESS),
          deleteItem(KEYS.REFRESH),
          deleteItem(KEYS.USER),
          deleteItem(KEYS.REMEMBER),
        ]);
      }
    } catch {
      // Fallback to in-memory session
    }
  },

  updateTokens: async (access, refresh) => {
    memorySession = {
      ...memorySession,
      access,
      refresh: refresh || memorySession.refresh,
    };
    if (memorySession.rememberMe) {
      try {
        await writeItem(KEYS.ACCESS, access);
        if (refresh) {
          await writeItem(KEYS.REFRESH, refresh);
        }
      } catch {
        // Ignore
      }
    }
  },

  updateUser: async (user) => {
    memorySession = { ...memorySession, user };
    if (memorySession.rememberMe) {
      try {
        await writeItem(KEYS.USER, JSON.stringify(user));
      } catch {
        // Ignore
      }
    }
  },

  clearSession: async () => {
    memorySession = { access: null, refresh: null, user: null, rememberMe: false };
    try {
      await Promise.all([
        deleteItem(KEYS.ACCESS),
        deleteItem(KEYS.REFRESH),
        deleteItem(KEYS.USER),
        deleteItem(KEYS.REMEMBER),
      ]);
    } catch {
      // Ignore
    }
  },
};
