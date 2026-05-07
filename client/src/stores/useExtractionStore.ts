import { create } from 'zustand';
import type { SlideshowItem, DownloadedImage, FailedItem } from '../types';
import { identifySlideshows, downloadSlideshowImages } from '../services/extractionQueue';
import { fileSystemService } from '../services/fileSystem';
import { useIngestionStore } from './useIngestionStore';

interface ExtractionState {
  // Unified phases
  phase: 'idle' | 'selecting-storage' | 'extracting' | 'paused' | 'complete' | 'error';
  storageMethod: 'native' | 'zip' | null;

  // Unified progress
  cursorIndex: number;
  totalLinks: number;
  savedPhotos: number;

  // Data
  slideshows: SlideshowItem[];
  skippedVideos: string[];
  downloaded: DownloadedImage[];
  failed: FailedItem[];

  // Control
  abortController: AbortController | null;
  outputDir: string | null;

  // Actions
  startExtraction: (method?: 'native' | 'zip') => Promise<void>;
  pause: () => void;
  resume: () => Promise<void>;
  retryFailed: () => Promise<void>;
  reset: () => void;
}

export const useExtractionStore = create<ExtractionState>((set, get) => ({
  phase: 'idle',
  storageMethod: null,
  cursorIndex: 0,
  totalLinks: 0,
  savedPhotos: 0,

  slideshows: [],
  skippedVideos: [],
  downloaded: [],
  failed: [],

  abortController: null,
  outputDir: null,

  startExtraction: async (method?: 'native' | 'zip') => {
    const links = useIngestionStore.getState().parsedLinks;
    if (links.length === 0) return;

    // Step 1: Storage Selection
    if (!method) {
      set({ phase: 'selecting-storage', totalLinks: links.length });
      return;
    }

    set({ storageMethod: method });

    // Step 2: Initialize File System
    if (method === 'native') {
      try {
        const dirName = await fileSystemService.selectDirectory();
        set({ outputDir: dirName });
      } catch (err: any) {
        if (err.message === 'USER_CANCELLED') {
          set({ phase: 'selecting-storage', storageMethod: null });
        } else {
          set({ phase: 'error' });
        }
        return;
      }
    } else {
      fileSystemService.forceZipFallback();
      set({ outputDir: 'Downloads (ZIP)' });
    }

    // Step 3: Setup Loop State
    const controller = new AbortController();
    set({
      phase: 'extracting',
      abortController: controller,
      cursorIndex: 0, // Fresh start
      savedPhotos: 0,
      slideshows: [],
      skippedVideos: [],
      failed: [],
      downloaded: [],
    });

    await processQueue(controller);
  },

  pause: () => {
    const { phase, abortController } = get();
    if (phase === 'extracting' && abortController) {
      abortController.abort();
      set({ phase: 'paused' });
    }
  },

  resume: async () => {
    const { phase } = get();
    if (phase !== 'paused') return;

    const controller = new AbortController();
    set({ phase: 'extracting', abortController: controller });

    await processQueue(controller);
  },

  retryFailed: async () => {
    console.warn("Retry failed not fully implemented in unified pipeline yet.");
  },

  reset: () => {
    get().abortController?.abort();
    set({
      phase: 'idle',
      storageMethod: null,
      cursorIndex: 0,
      totalLinks: 0,
      savedPhotos: 0,
      slideshows: [],
      skippedVideos: [],
      downloaded: [],
      failed: [],
      outputDir: null,
    });
  }
}));

async function processQueue(controller: AbortController) {
  const state = useExtractionStore.getState();
  const links = useIngestionStore.getState().parsedLinks;
  let currentIndex = state.cursorIndex;

  const BATCH_SIZE = 10;

  for (let i = currentIndex; i < links.length; i += BATCH_SIZE) {
    if (controller.signal.aborted) break;

    const batch = links.slice(i, i + BATCH_SIZE);
    const batchOffset = i;
    
    // Concurrently Identify and Download
    const identResult = await identifySlideshows(
      batch,
      (update) => {
        useExtractionStore.setState((s) => ({
          // update.current is 1-indexed within the current batch; add the
          // batch's global offset so the counter advances per link rather
          // than jumping every BATCH_SIZE links.
          cursorIndex: Math.max(s.cursorIndex, batchOffset + update.current),
          slideshows: update.result?.slideshow ? [...s.slideshows, update.result.slideshow] : s.slideshows,
          skippedVideos: update.result?.type === 'video' ? [...s.skippedVideos, update.item || ''] : s.skippedVideos,
          failed: update.result?.failed ? [...s.failed, update.result.failed] : s.failed,
        }));
      },
      controller.signal
    );

    if (controller.signal.aborted) break;

    if (identResult.slideshows.length > 0) {
      await downloadSlideshowImages(
        identResult.slideshows,
        (update) => {
          useExtractionStore.setState((s) => ({
            savedPhotos: s.savedPhotos + (update.result?.downloaded ? 1 : 0),
            downloaded: update.result?.downloaded ? [...s.downloaded, update.result.downloaded] : s.downloaded,
            failed: update.result?.failed ? [...s.failed, update.result.failed] : s.failed,
          }));
        },
        controller.signal
      );
    }

    if (controller.signal.aborted) break;

    // Update cursor index after completing a batch
    currentIndex = Math.min(i + BATCH_SIZE, links.length);
    useExtractionStore.setState({ cursorIndex: currentIndex });
  }

  // If completed naturally without abortion
  if (!controller.signal.aborted) {
    await fileSystemService.finalize();
    useExtractionStore.setState({ phase: 'complete' });
  }
}
