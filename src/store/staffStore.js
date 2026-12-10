import { create } from 'zustand';
import client from '../api/client';
import { extractApiError } from './authStore';
import { useDashboardStore } from './dashboardStore';

const syncDashboard = () => {
  useDashboardStore.getState().fetchSummary({ refresh: true }).catch(() => {});
};

export const useStaffStore = create((set, get) => ({
  staffList: [],
  designations: [],
  attendance: [],
  advances: [],
  salarySlips: [],
  loading: false,
  error: null,

  fetchStaffOverview: async () => {
    set({ loading: true, error: null });
    try {
      const [staffRes, desRes, attRes, advRes, salRes] = await Promise.all([
        client.get('staff/'),
        client.get('designations/'),
        client.get('attendance/'),
        client.get('advances/'),
        client.get('salary/'),
      ]);
      set({
        staffList: staffRes.data || [],
        designations: (desRes.data || []).filter((d) => d.is_active !== false),
        attendance: attRes.data || [],
        advances: advRes.data || [],
        salarySlips: salRes.data || [],
        loading: false,
      });
      return { ok: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load staff & payroll data.');
      set({ loading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  createStaff: async (payload) => {
    try {
      const res = await client.post('staff/', payload);
      await get().fetchStaffOverview();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to add staff member.') };
    }
  },

  updateStaff: async (id, payload) => {
    try {
      const res = await client.patch(`staff/${id}/`, payload);
      await get().fetchStaffOverview();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to update staff member.') };
    }
  },

  bulkSaveAttendance: async (dateStr, gridRecords) => {
    try {
      const res = await client.post('attendance/bulk-save/', {
        dateStr,
        gridRecords,
      });
      await get().fetchStaffOverview();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to save attendance.') };
    }
  },

  approveAttendance: async (dateStr, staffId = null) => {
    try {
      const payload = { dateStr };
      if (staffId) payload.staff_id = staffId;
      const res = await client.post('attendance/approve/', payload);
      await get().fetchStaffOverview();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to approve attendance.') };
    }
  },

  rejectAttendance: async (dateStr, staffId = null) => {
    try {
      const payload = { dateStr };
      if (staffId) payload.staff_id = staffId;
      const res = await client.post('attendance/reject/', payload);
      await get().fetchStaffOverview();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to reject attendance.') };
    }
  },

  createAdvance: async (payload) => {
    try {
      const res = await client.post('advances/', payload);
      await get().fetchStaffOverview();
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to issue advance loan.') };
    }
  },

  generateSalaries: async (monthStr) => {
    try {
      const res = await client.post('salary/generate/', { month: monthStr });
      await get().fetchStaffOverview();
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to compute salary sheet.') };
    }
  },

  disburseSalary: async (slipId, { amount, payment_mode, notes }) => {
    try {
      const res = await client.post(`salary/${slipId}/disburse/`, {
        amount,
        payment_mode,
        notes: notes || '',
      });
      await get().fetchStaffOverview();
      syncDashboard();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Failed to record salary payment.') };
    }
  },
}));
