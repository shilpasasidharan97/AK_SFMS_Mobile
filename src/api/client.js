import axios from 'axios';
import { appConfig } from '../constants/appConfig';
import { authStorage } from '../utils/authStorage';
import { useNetworkStore } from '../store/networkStore';

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

const client = axios.create({
  baseURL: appConfig.API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

client.interceptors.request.use(
  (config) => {
    const token = authStorage.getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

client.interceptors.response.use(
  (response) => {
    if (useNetworkStore.getState().serverUnreachable) {
      useNetworkStore.getState().setServerUnreachable(false);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const reqUrl = originalRequest?.url || '';
    const isAuthEndpoint =
      reqUrl.includes('auth/login/') || reqUrl.includes('auth/token/refresh/');

    if (!error.response && error.code !== 'ERR_CANCELED') {
      useNetworkStore.getState().setServerUnreachable(true);
    }

    if (
      error.response &&
      error.response.status === 401 &&
      !originalRequest?._retry &&
      !isAuthEndpoint
    ) {
      originalRequest._retry = true;
      const refreshToken = authStorage.getRefreshToken();

      if (refreshToken) {
        try {
          const response = await axios.post(
            `${appConfig.API_BASE_URL}auth/token/refresh/`,
            { refresh: refreshToken },
            { timeout: 12000 }
          );
          if (response.status === 200) {
            const { access, refresh } = response.data;
            await authStorage.updateTokens(access, refresh);
            originalRequest.headers.Authorization = `Bearer ${access}`;
            return client(originalRequest);
          }
        } catch {
          await authStorage.clearSession();
          unauthorizedHandler?.();
        }
      } else {
        await authStorage.clearSession();
        unauthorizedHandler?.();
      }
    }

    return Promise.reject(error);
  }
);

export default client;
