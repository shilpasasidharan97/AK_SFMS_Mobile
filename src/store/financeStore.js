import { create } from 'zustand';
import client from '../api/client';
import { extractApiError } from './authStore';
import { useDashboardStore } from './dashboardStore';
import { getTodayLocalStr } from '../utils/dateUtils';

const syncDashboard = () => {
  useDashboardStore.getState().fetchSummary({ refresh: true }).catch(() => {});
};

export const useFinanceStore = create((set, get) => ({
  // Daily Billing
  billings: [],
  daySummary: null,
  billingAuditLogs: [],
  billingLoading: false,

  // Expenses & Categories
  categories: [],
  expenses: [],
  expensesLoading: false,

  // Purchases & Vendors
  purchases: [],
  vendors: [],
  purchasesLoading: false,

  // Cash Flow Ledger & Adjustments
  ledger: [],
  adjustments: [],
  ledgerLoading: false,

  error: null,

  // ---------------- BILLING ----------------
  fetchBillings: async () => {
    set({ billingLoading: true, error: null });
    try {
      const res = await client.get('billing/');
      set({ billings: res.data || [], billingLoading: false });
      return { ok: true, data: res.data };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load daily billings.');
      set({ billingLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  fetchDaySummary: async (dateStr) => {
    try {
      const target = dateStr || getTodayLocalStr();
      const res = await client.get('billing/day-summary/', { params: { date: target } });
      set({ daySummary: res.data });
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to fetch day summary.') };
    }
  },

  saveBilling: async (payload, isEdit = false) => {
    try {
      const res = isEdit
        ? await client.patch(`billing/${payload.date}/`, payload)
        : await client.post('billing/', payload);
      await Promise.all([get().fetchBillings(), get().fetchDaySummary(payload.date)]);
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to save billing entry.') };
    }
  },

  deleteBilling: async (dateStr) => {
    try {
      await client.delete(`billing/${dateStr}/`);
      await get().fetchBillings();
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete billing entry.') };
    }
  },

  fetchBillingAuditLogs: async (dateStr = null) => {
    try {
      const params = dateStr ? { date: dateStr } : {};
      const res = await client.get('billing/audit-logs/', { params });
      set({ billingAuditLogs: res.data || [] });
      return { ok: true, data: res.data || [] };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to load billing audit logs.') };
    }
  },

  // ---------------- EXPENSES ----------------
  fetchCategories: async () => {
    try {
      const res = await client.get('categories/');
      set({ categories: res.data || [] });
      return { ok: true, data: res.data || [] };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to load expense categories.') };
    }
  },

  fetchExpenses: async () => {
    set({ expensesLoading: true, error: null });
    try {
      const [expRes, catRes] = await Promise.all([
        client.get('expenses/'),
        client.get('categories/'),
      ]);
      set({
        expenses: expRes.data || [],
        categories: catRes.data || [],
        expensesLoading: false,
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load expenses.');
      set({ expensesLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  createExpense: async (payload, receiptAsset = null) => {
    try {
      let res;
      if (receiptAsset?.uri) {
        const formData = new FormData();
        formData.append('date', payload.date);
        formData.append('category', String(payload.category));
        formData.append('paid_to', payload.paid_to.trim());
        formData.append('amount', String(payload.amount));
        if (payload.description?.trim()) {
          formData.append('description', payload.description.trim());
        }
        if (payload.note?.trim()) {
          formData.append('note', payload.note.trim());
        }
        const rawName = receiptAsset.fileName || receiptAsset.uri.split('/').pop() || 'receipt.jpg';
        const hasExt = /\.(jpg|jpeg|png|webp|pdf)$/i.test(rawName);
        const fileName = hasExt ? rawName : `${rawName}.jpg`;
        const mimeType = receiptAsset.mimeType || 'image/jpeg';
        formData.append('receipt', {
          uri: receiptAsset.uri,
          name: fileName,
          type: mimeType,
        });
        res = await client.post('expenses/', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 30000,
        });
      } else {
        res = await client.post('expenses/', {
          date: payload.date,
          category: payload.category,
          paid_to: payload.paid_to.trim(),
          amount: payload.amount,
          description: payload.description?.trim() || '',
          note: payload.note?.trim() || '',
        });
      }
      await get().fetchExpenses();
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to save expense.') };
    }
  },

  deleteExpense: async (id) => {
    try {
      await client.delete(`expenses/${id}/`);
      await get().fetchExpenses();
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete expense.') };
    }
  },

  // ---------------- PURCHASES ----------------
  fetchPurchases: async () => {
    set({ purchasesLoading: true, error: null });
    try {
      const [purRes, venRes] = await Promise.all([
        client.get('purchases/'),
        client.get('vendors/'),
      ]);
      set({
        purchases: purRes.data || [],
        vendors: (venRes.data || []).filter((v) => v.is_active !== false),
        purchasesLoading: false,
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load purchases.');
      set({ purchasesLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  createPurchase: async (payload) => {
    try {
      const res = await client.post('purchases/', payload);
      await get().fetchPurchases();
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to log purchase.') };
    }
  },

  deletePurchase: async (id) => {
    try {
      await client.delete(`purchases/${id}/`);
      await get().fetchPurchases();
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete purchase.') };
    }
  },

  // ---------------- CASH FLOW LEDGER ----------------
  fetchLedger: async () => {
    set({ ledgerLoading: true, error: null });
    try {
      const [ledRes, adjRes] = await Promise.all([
        client.get('ledger/'),
        client.get('adjustments/'),
      ]);
      set({
        ledger: ledRes.data || [],
        adjustments: adjRes.data || [],
        ledgerLoading: false,
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load cash flow ledger.');
      set({ ledgerLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  createAdjustment: async (payload) => {
    try {
      const res = await client.post('adjustments/', payload);
      await get().fetchLedger();
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to save balance adjustment.') };
    }
  },
}));
