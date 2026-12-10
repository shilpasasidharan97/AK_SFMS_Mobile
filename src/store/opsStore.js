import { create } from 'zustand';
import client from '../api/client';
import { extractApiError } from './authStore';
import { useDashboardStore } from './dashboardStore';

const syncDashboard = () => {
  useDashboardStore.getState().fetchSummary({ refresh: true }).catch(() => {});
};

export const useOpsStore = create((set, get) => ({
  // Notes & Assignees
  notes: [],
  assignees: [],
  notesLoading: false,

  // Reports
  reportData: null,
  reportLoading: false,

  // Admin Settings (Users, Designations, Categories, Audit Logs)
  users: [],
  designations: [],
  categories: [],
  auditLogs: [],
  adminLoading: false,

  error: null,

  // ---------------- NOTES ----------------
  fetchNotes: async () => {
    set({ notesLoading: true, error: null });
    try {
      const [notesRes, assRes] = await Promise.all([
        client.get('notes/'),
        client.get('auth/assignees/'),
      ]);
      set({
        notes: notesRes.data || [],
        assignees: assRes.data || [],
        notesLoading: false,
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load notes.');
      set({ notesLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  createNote: async (payload) => {
    try {
      const res = await client.post('notes/', payload);
      await get().fetchNotes();
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to create note.') };
    }
  },

  updateNote: async (id, payload) => {
    try {
      const res = await client.patch(`notes/${id}/`, payload);
      await get().fetchNotes();
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to update note.') };
    }
  },

  deleteNote: async (id) => {
    try {
      await client.delete(`notes/${id}/`);
      await get().fetchNotes();
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete note.') };
    }
  },

  // ---------------- REPORTS ----------------
  fetchReport: async ({ mode, date, month }) => {
    set({ reportLoading: true, error: null });
    try {
      const params = { mode };
      if (mode === 'monthly') params.month = month;
      else params.date = date;
      const res = await client.get('reports/summary/', { params });
      set({ reportData: res.data, reportLoading: false });
      return { ok: true, data: res.data };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load report.');
      set({ reportLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  fetchReportCsvText: async ({ mode, date, month }) => {
    try {
      const params = { mode };
      if (mode === 'monthly') params.month = month;
      else params.date = date;
      const res = await client.get('reports/export/', {
        params,
        responseType: 'text',
      });
      return { ok: true, csv: typeof res.data === 'string' ? res.data : String(res.data || '') };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to export CSV report.') };
    }
  },

  // ---------------- SHOP ADMIN SETTINGS ----------------
  fetchAdminSettings: async () => {
    set({ adminLoading: true, error: null });
    try {
      const [uRes, dRes, cRes, aRes] = await Promise.all([
        client.get('auth/users/'),
        client.get('designations/'),
        client.get('categories/'),
        client.get('audit-logs/', { params: { limit: 150 } }),
      ]);
      set({
        users: uRes.data || [],
        designations: (dRes.data || []).filter((d) => d.is_active !== false),
        categories: cRes.data || [],
        auditLogs: aRes.data || [],
        adminLoading: false,
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load admin settings.');
      set({ adminLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  createUserAccount: async ({ name, username, designation, email }) => {
    try {
      const payload = {
        name: name.trim(),
        username: username.trim(),
        designation,
      };
      if (email?.trim()) payload.email = email.trim();
      const res = await client.post('auth/users/', payload);
      await get().fetchAdminSettings();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to create user account.') };
    }
  },

  toggleUserActive: async (userId, isActive) => {
    try {
      const res = await client.patch(`auth/users/${userId}/`, { is_active: isActive });
      await get().fetchAdminSettings();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to update user status.') };
    }
  },

  createCategory: async ({ name, is_fixed, fixed_amount }) => {
    try {
      const payload = {
        name: name.trim(),
        is_fixed: Boolean(is_fixed),
        fixed_amount: is_fixed ? Number(fixed_amount || 0).toFixed(2) : '0.00',
      };
      const res = await client.post('categories/', payload);
      await get().fetchAdminSettings();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to create expense category.') };
    }
  },

  deleteCategory: async (id) => {
    try {
      await client.delete(`categories/${id}/`);
      await get().fetchAdminSettings();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete expense category.') };
    }
  },
}));
