import { create } from 'zustand';
import client from '../api/client';
import { extractApiError } from './authStore';
import { useDashboardStore } from './dashboardStore';

const syncDashboard = () => {
  useDashboardStore.getState().fetchSummary({ refresh: true }).catch(() => {});
};

export const usePartyStore = create((set, get) => ({
  // Lists
  customers: [],
  vendors: [],
  vendorTypes: [],
  listLoading: false,

  // Active Customer Detail
  activeCustomer: null,
  customerSales: [],
  customerPayments: [],
  customerDetailLoading: false,

  // Active Vendor Detail
  activeVendor: null,
  vendorPurchases: [],
  vendorPayments: [],
  vendorDetailLoading: false,

  error: null,

  // ---------------- DIRECTORY ----------------
  fetchPartiesDirectory: async () => {
    set({ listLoading: true, error: null });
    try {
      const [custRes, venRes, vtRes] = await Promise.all([
        client.get('customers/'),
        client.get('vendors/'),
        client.get('vendor-types/'),
      ]);
      set({
        customers: custRes.data || [],
        vendors: venRes.data || [],
        vendorTypes: (vtRes.data || []).filter((t) => t.is_active !== false),
        listLoading: false,
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load customers and vendors.');
      set({ listLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  // ---------------- CUSTOMERS ----------------
  createCustomer: async (payload) => {
    try {
      const res = await client.post('customers/', payload);
      await get().fetchPartiesDirectory();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to add customer.') };
    }
  },

  updateCustomer: async (id, payload) => {
    try {
      const res = await client.patch(`customers/${id}/`, payload);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().activeCustomer?.id === id ? get().fetchCustomerDetail(id) : Promise.resolve(),
      ]);
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to update customer.') };
    }
  },

  deleteCustomer: async (id) => {
    try {
      await client.delete(`customers/${id}/`);
      await get().fetchPartiesDirectory();
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete customer.') };
    }
  },

  fetchCustomerDetail: async (id) => {
    set({ customerDetailLoading: true, error: null });
    try {
      const [cRes, sRes, pRes] = await Promise.all([
        client.get(`customers/${id}/`),
        client.get('customer-sales/', { params: { customer: id } }),
        client.get('customer-payments/', { params: { customer: id } }),
      ]);
      set({
        activeCustomer: cRes.data,
        customerSales: sRes.data || [],
        customerPayments: pRes.data || [],
        customerDetailLoading: false,
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load customer ledger.');
      set({ customerDetailLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  createCustomerSale: async (payload) => {
    try {
      const res = await client.post('customer-sales/', payload);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().fetchCustomerDetail(payload.customer),
      ]);
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to record customer sale.') };
    }
  },

  deleteCustomerSale: async (saleId, customerId) => {
    try {
      await client.delete(`customer-sales/${saleId}/`);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().fetchCustomerDetail(customerId),
      ]);
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete customer sale.') };
    }
  },

  createCustomerPayment: async (payload) => {
    try {
      const res = await client.post('customer-payments/', payload);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().activeCustomer?.id === payload.customer
          ? get().fetchCustomerDetail(payload.customer)
          : Promise.resolve(),
      ]);
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to record payment.') };
    }
  },

  deleteCustomerPayment: async (paymentId, customerId) => {
    try {
      await client.delete(`customer-payments/${paymentId}/`);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().fetchCustomerDetail(customerId),
      ]);
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete payment.') };
    }
  },

  // ---------------- VENDORS ----------------
  createVendor: async (payload) => {
    try {
      const res = await client.post('vendors/', payload);
      await get().fetchPartiesDirectory();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to add vendor.') };
    }
  },

  updateVendor: async (id, payload) => {
    try {
      const res = await client.patch(`vendors/${id}/`, payload);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().activeVendor?.id === id ? get().fetchVendorDetail(id) : Promise.resolve(),
      ]);
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to update vendor.') };
    }
  },

  deleteVendor: async (id) => {
    try {
      await client.delete(`vendors/${id}/`);
      await get().fetchPartiesDirectory();
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete vendor.') };
    }
  },

  fetchVendorDetail: async (id) => {
    set({ vendorDetailLoading: true, error: null });
    try {
      const [vRes, purRes, payRes] = await Promise.all([
        client.get(`vendors/${id}/`),
        client.get('purchases/', { params: { vendor: id } }),
        client.get('vendor-payments/', { params: { vendor: id } }),
      ]);
      set({
        activeVendor: vRes.data,
        vendorPurchases: purRes.data || [],
        vendorPayments: payRes.data || [],
        vendorDetailLoading: false,
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load vendor ledger.');
      set({ vendorDetailLoading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  createVendorPurchase: async (payload) => {
    try {
      const res = await client.post('purchases/', payload);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().fetchVendorDetail(payload.vendor),
      ]);
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to log vendor purchase.') };
    }
  },

  deleteVendorPurchase: async (purchaseId, vendorId) => {
    try {
      await client.delete(`purchases/${purchaseId}/`);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().fetchVendorDetail(vendorId),
      ]);
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete purchase.') };
    }
  },

  createVendorPayment: async (payload) => {
    try {
      const res = await client.post('vendor-payments/', payload);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().activeVendor?.id === payload.vendor
          ? get().fetchVendorDetail(payload.vendor)
          : Promise.resolve(),
      ]);
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to record vendor payment.') };
    }
  },

  deleteVendorPayment: async (paymentId, vendorId) => {
    try {
      await client.delete(`vendor-payments/${paymentId}/`);
      await Promise.all([
        get().fetchPartiesDirectory(),
        get().fetchVendorDetail(vendorId),
      ]);
      syncDashboard();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to delete vendor payment.') };
    }
  },
}));
