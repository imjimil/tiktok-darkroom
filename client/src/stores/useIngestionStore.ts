// ──────────────────────────────────────────────
// TikTok Darkroom — Ingestion Store (Zustand)
// ──────────────────────────────────────────────
// Manages the parsed TikTok data export state.

import { create } from 'zustand';
import type { ParsedLink } from '../types';
import { parseExportFile, getParseStats } from '../services/parser';

interface IngestionState {
  // State
  status: 'idle' | 'parsing' | 'parsed' | 'error';
  parsedLinks: ParsedLink[];
  parseError: string | null;
  stats: { total: number; favorites: number; history: number; likes: number };
  fileName: string | null;

  // Actions
  ingestFile: (file: File) => Promise<void>;
  clearData: () => void;
}

export const useIngestionStore = create<IngestionState>((set) => ({
  status: 'idle',
  parsedLinks: [],
  parseError: null,
  stats: { total: 0, favorites: 0, history: 0, likes: 0 },
  fileName: null,

  ingestFile: async (file: File) => {
    set({ status: 'parsing', parseError: null, fileName: file.name });

    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const links = parseExportFile(json);

      if (links.length === 0) {
        set({
          status: 'error',
          parseError: 'No bookmarked video links found in this file. Make sure you exported your TikTok data in JSON format.',
          parsedLinks: [],
          stats: { total: 0, favorites: 0, history: 0, likes: 0 },
        });
        return;
      }

      const stats = getParseStats(links);
      set({ status: 'parsed', parsedLinks: links, stats });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse file';
      set({
        status: 'error',
        parseError: `Parse error: ${message}`,
        parsedLinks: [],
      });
    }
  },

  clearData: () => {
    set({
      status: 'idle',
      parsedLinks: [],
      parseError: null,
      stats: { total: 0, favorites: 0, history: 0, likes: 0 },
      fileName: null,
    });
  },
}));
