import { create } from 'zustand';

export const useNetworkStore = create((set) => ({
  isOffline: false,
  serverUnreachable: false,

  setIsOffline: (offline) =>
    set((state) => ({
      isOffline: Boolean(offline),
      serverUnreachable: offline ? state.serverUnreachable : false,
    })),

  setServerUnreachable: (unreachable) =>
    set({ serverUnreachable: Boolean(unreachable) }),

  clearNetworkAlert: () => set({ isOffline: false, serverUnreachable: false }),
}));
