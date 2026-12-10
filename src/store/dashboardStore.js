import { create } from 'zustand';
import client from '../api/client';
import { getTodayLocalStr } from '../utils/dateUtils';
import { extractApiError } from './authStore';

export const useDashboardStore = create((set) => ({
  summary: null,
  isLoading: false,
  isRefreshing: false,
  error: null,
  lastUpdated: null,

  fetchSummary: async ({ refresh = false, date = null } = {}) => {
    set(refresh ? { isRefreshing: true, error: null } : { isLoading: true, error: null });
    try {
      const targetDate = date || getTodayLocalStr();
      const response = await client.get('dashboard/summary/', {
        params: { date: targetDate },
      });
      set({
        summary: response.data,
        isLoading: false,
        isRefreshing: false,
        error: null,
        lastUpdated: new Date().toISOString(),
      });
      return { ok: true, data: response.data };
    } catch (err) {
      const msg = extractApiError(err, 'Could not load dashboard summary.');
      set({
        isLoading: false,
        isRefreshing: false,
        error: msg,
      });
      return { ok: false, error: msg };
    }
  },

  reset: () => set({ summary: null, isLoading: false, isRefreshing: false, error: null }),
}));
