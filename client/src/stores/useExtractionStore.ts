// ──────────────────────────────────────────────
// TikTok Darkroom — Extraction Store (Zustand)
// ──────────────────────────────────────────────
// Manages the download queue, progress, and results.

import { create } from 'zustand';
import type { SlideshowItem, DownloadedImage, FailedItem } from '../types';
import { identifySlideshows, downloadSlideshowImages } from '../services/extractionQueue';
import { fileSystemService } from '../services/fileSystem';
import { useIngestionStore } from './useIngestionStore';

interface ExtractionState {
  // Phase tracking
  phase: 'idle' | 'selecting-dir' | 'identifying' | 'downloading' | 'paused' | 'complete';

  // Phase 1 results
  slideshows: SlideshowItem[];
  skippedVideos: string[];
  identifyProgress: { current: number; total: number };

  // Phase 2 results
  downloaded: DownloadedImage[];
  failed: FailedItem[];
  downloadProgress: { current: number; total: number };

  // Control
  abortController: AbortController | null;
  outputDir: string | null;

  // Actions
  startExtraction: () => Promise<void>;
  pause: () => void;
  resume: () => Promise<void>;
  retryFailed: () => Promise<void>;
  reset: () => void;
}

export const useExtractionStore = create<ExtractionState>((set, get) => ({
  phase: 'idle',
  slideshows: [],
  skippedVideos: [],
  identifyProgress: { current: 0, total: 0 },
  downloaded: [],
  failed: [],
  downloadProgress: { current: 0, total: 0 },
  abortController: null,
  outputDir: null,

  startExtraction: async () => {
    const links = useIngestionStore.getState().parsedLinks;
    if (links.length === 0) return;

    // Step 1: Select output directory
    set({ phase: 'selecting-dir' });
    try {
      const dirName = await fileSystemService.selectDirectory();
      set({ outputDir: dirName });
    } catch {
      set({ phase: 'idle' });
      return;
    }

    const controller = new AbortController();
    set({
      phase: 'identifying',
      abortController: controller,
      slideshows: [],
      skippedVideos: [],
      failed: [],
      downloaded: [],
      identifyProgress: { current: 0, total: links.length },
      downloadProgress: { current: 0, total: 0 },
    });

    // We'll process in batches to keep the UI responsive and start downloads early
    const BATCH_SIZE = 10;
    for (let i = 0; i < links.length; i += BATCH_SIZE) {
      if (controller.signal.aborted) break;

      const batch = links.slice(i, i + BATCH_SIZE);
      
      // Phase 1: Identify this batch
      const identResult = await identifySlideshows(
        batch,
        (update) => {
          set((state) => ({
            identifyProgress: { 
              current: i + update.current, 
              total: links.length 
            },
            slideshows: update.result?.slideshow
              ? [...state.slideshows, update.result.slideshow]
              : state.slideshows,
            skippedVideos: update.result?.type === 'video'
              ? [...state.skippedVideos, update.item || '']
              : state.skippedVideos,
            failed: update.result?.failed
              ? [...state.failed, update.result.failed]
              : state.failed,
          }));
        },
        controller.signal
      );

      if (controller.signal.aborted) break;

      // Phase 2: Immediately download any slideshows found in this batch
      if (identResult.slideshows.length > 0) {
        const currentPhase = get().phase;
        if (currentPhase !== 'downloading') {
          set({ phase: 'downloading' });
        }

        // Update total images count for progress bar
        const newImagesCount = identResult.slideshows.reduce((s, ss) => s + ss.images.length, 0);
        set((state) => ({
          downloadProgress: { 
            ...state.downloadProgress, 
            total: state.downloadProgress.total + newImagesCount 
          }
        }));

        await downloadSlideshowImages(
          identResult.slideshows,
          (update) => {
            set((state) => ({
              downloadProgress: { 
                current: state.downloaded.length + (update.result?.downloaded ? 1 : 0), 
                total: state.downloadProgress.total 
              },
              downloaded: update.result?.downloaded
                ? [...state.downloaded, update.result.downloaded]
                : state.downloaded,
              failed: update.result?.failed
                ? [...state.failed, update.result.failed]
                : state.failed,
            }));
          },
          controller.signal
        );

        // Switch back to 'identifying' if we have more links to check
        if (i + BATCH_SIZE < links.length && !controller.signal.aborted) {
          set({ phase: 'identifying' });
        }
      }
    }

    // Finalize ZIP if using fallback
    await fileSystemService.finalize();
    set({ phase: 'complete', abortController: null });
  },

  pause: () => {
    const { abortController } = get();
    if (abortController) {
      abortController.abort();
      set({ phase: 'paused', abortController: null });
    }
  },

  resume: async () => {
    // Re-start downloading remaining slideshows
    const { slideshows, downloaded } = get();
    const downloadedPostIds = new Set(downloaded.map((d) => d.postId));

    // Filter out already-downloaded slideshows
    const remaining = slideshows.filter((s) => !downloadedPostIds.has(s.link.id));

    if (remaining.length === 0) {
      set({ phase: 'complete' });
      return;
    }

    const controller = new AbortController();
    set({ phase: 'downloading', abortController: controller });

    await downloadSlideshowImages(
      remaining,
      (update) => {
        set((state) => ({
          downloadProgress: { 
            current: state.downloaded.length + (update.result?.downloaded ? 1 : 0), 
            total: state.downloadProgress.total 
          },
          downloaded: update.result?.downloaded
            ? [...state.downloaded, update.result.downloaded]
            : state.downloaded,
          failed: update.result?.failed
            ? [...state.failed, update.result.failed]
            : state.failed,
        }));
      },
      controller.signal
    );

    // Finalize ZIP if using fallback
    await fileSystemService.finalize();
    set({ phase: 'complete', abortController: null });
  },

  retryFailed: async () => {
    // TODO: retry logic
    console.log('Retry not yet implemented');
  },

  reset: () => {
    const { abortController } = get();
    if (abortController) abortController.abort();

    set({
      phase: 'idle',
      slideshows: [],
      skippedVideos: [],
      identifyProgress: { current: 0, total: 0 },
      downloaded: [],
      failed: [],
      downloadProgress: { current: 0, total: 0 },
      abortController: null,
      outputDir: null,
    });
  },
}));
