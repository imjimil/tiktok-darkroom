// ──────────────────────────────────────────────
// TikTok Darkroom — Ingestion Store (Zustand)
// ──────────────────────────────────────────────
// Manages the parsed TikTok data export state.

import { create } from 'zustand';
import type { ParsedLink, PersistedSession } from '../types';
import { parseExportFile, getParseStats } from '../services/parser';
import { saveSession, clearSession } from '../services/sessionStore';

interface IngestionStats {
  total: number;
  favorites: number;
}

interface IngestionState {
  // State
  status: 'idle' | 'parsing' | 'parsed' | 'error';
  parsedLinks: ParsedLink[];
  parseError: string | null;
  stats: IngestionStats;
  fileName: string | null;

  // Actions
  ingestFile: (file: File) => Promise<void>;
  clearData: () => void;
  hydrate: (snapshot: { parsedLinks: ParsedLink[]; fileName: string | null }) => void;
}

const EMPTY_STATS: IngestionStats = { total: 0, favorites: 0 };

export const useIngestionStore = create<IngestionState>((set) => ({
  status: 'idle',
  parsedLinks: [],
  parseError: null,
  stats: EMPTY_STATS,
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
          parseError: 'No bookmarked videos found in this file. Make sure you exported your TikTok data in JSON format and that you have bookmarked content.',
          parsedLinks: [],
          stats: EMPTY_STATS,
        });
        return;
      }

      const stats = getParseStats(links);
      set({ status: 'parsed', parsedLinks: links, stats });

      // Persist a fresh session so the parsed file alone survives reload.
      const snapshot: PersistedSession = {
        schemaVersion: 1,
        fileName: file.name,
        sessionStartedAt: Date.now(),
        lastActivityAt: Date.now(),
        parsedLinks: links,
        phase: 'idle',
        storageMethod: null,
        outputDir: null,
        cursorIndex: 0,
        totalLinks: 0,
        savedPhotos: 0,
        slideshows: [],
        skippedVideos: [],
        failed: [],
        manifest: [],
      };
      await saveSession(snapshot);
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
      stats: EMPTY_STATS,
      fileName: null,
    });
    void clearSession();
  },

  hydrate: ({ parsedLinks, fileName }) => {
    set({
      status: parsedLinks.length > 0 ? 'parsed' : 'idle',
      parsedLinks,
      fileName,
      stats: { total: parsedLinks.length, favorites: parsedLinks.length },
      parseError: null,
    });
  },
}));
