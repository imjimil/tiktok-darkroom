// ──────────────────────────────────────────────
// TikTok Darkroom — UI Store (Zustand)
// ──────────────────────────────────────────────
// Manages view mode, selections, and UI state.

import { create } from 'zustand';
import type { ViewMode } from '../types';

interface UIState {
  viewMode: ViewMode;
  selectedImageIndex: number | null;
  isSidebarOpen: boolean;

  // Actions
  setViewMode: (mode: ViewMode) => void;
  selectImage: (index: number | null) => void;
  toggleSidebar: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  viewMode: 'landing',
  selectedImageIndex: null,
  isSidebarOpen: true,

  setViewMode: (mode) => set({ viewMode: mode, selectedImageIndex: null }),
  selectImage: (index) => set({ selectedImageIndex: index }),
  toggleSidebar: () => set((s) => ({ isSidebarOpen: !s.isSidebarOpen })),
}));
