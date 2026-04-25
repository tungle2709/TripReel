import { create } from "zustand";
import type { AppState, Location } from "./types";

export const useAppStore = create<AppState>((set) => ({
  locations: [],
  selectedId: null,
  isModalOpen: false,
  isProcessing: false,
  error: null,

  setLocations: (locations: Location[]) => set({ locations }),
  selectLocation: (id: string | null) => set({ selectedId: id }),
  openModal: () => set({ isModalOpen: true, error: null }),
  closeModal: () => set({ isModalOpen: false, error: null }),
  setProcessing: (v: boolean) => set({ isProcessing: v }),
  setError: (msg: string | null) => set({ error: msg }),
}));
