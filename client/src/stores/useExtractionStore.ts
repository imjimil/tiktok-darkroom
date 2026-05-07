import { create } from 'zustand';
import type { SlideshowItem, FailedItem, DownloadedImage, PersistedSession, ExtractionPhase } from '../types';
import { identifySlideshows, downloadSlideshowImages } from '../services/extractionQueue';
import { fileSystemService } from '../services/fileSystem';
import { useIngestionStore } from './useIngestionStore';
import { saveSession, clearSession, saveDirHandle } from '../services/sessionStore';
import { clearImageCache } from '../services/imageCache';

interface ExtractionState {
  phase: ExtractionPhase;
  storageMethod: 'native' | 'zip' | null;

  cursorIndex: number;
  totalLinks: number;
  savedPhotos: number;

  slideshows: SlideshowItem[];
  skippedVideos: string[];
  /**
   * Manifest of saved images. Stored objects are PersistedDownload-shaped
   * (no `blobUrl`); the gallery resolves blob URLs lazily through imageCache.
   */
  downloaded: DownloadedImage[];
  failed: FailedItem[];

  abortController: AbortController | null;
  outputDir: string | null;
  sessionStartedAt: number | null;

  startExtraction: (method?: 'native' | 'zip') => Promise<void>;
  enterPreflight: () => void;
  beginStorageSelection: () => void;
  pause: () => void;
  resume: () => Promise<void>;
  retryFailed: () => Promise<void>;
  reset: () => Promise<void>;
  shelve: () => void;
  hydrate: (snapshot: PersistedSession) => void;
}

const PREFLIGHT_THRESHOLD = 500;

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
  sessionStartedAt: null,

  startExtraction: async (method?: 'native' | 'zip') => {
    const links = useIngestionStore.getState().parsedLinks;
    if (links.length === 0) return;

    // Step 1: pre-flight gate for large archives
    if (!method) {
      const phase: ExtractionPhase = links.length > PREFLIGHT_THRESHOLD ? 'preflight' : 'selecting-storage';
      set({
        phase,
        totalLinks: links.length,
        sessionStartedAt: get().sessionStartedAt ?? Date.now(),
      });
      void persistSnapshot();
      return;
    }

    set({ storageMethod: method });

    // Step 2: initialize file system
    if (method === 'native') {
      try {
        const result = await fileSystemService.selectDirectory();
        set({ outputDir: result.name });
        if (result.handle) {
          await saveDirHandle(result.handle);
        }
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

    // Step 3: setup loop state (fresh extraction always starts at 0)
    const controller = new AbortController();
    set({
      phase: 'extracting',
      abortController: controller,
      cursorIndex: 0,
      savedPhotos: 0,
      slideshows: [],
      skippedVideos: [],
      failed: [],
      downloaded: [],
    });
    void persistSnapshot();

    await processQueue(controller);
  },

  enterPreflight: () => {
    const links = useIngestionStore.getState().parsedLinks;
    if (links.length === 0) return;
    set({
      phase: 'preflight',
      totalLinks: links.length,
      sessionStartedAt: get().sessionStartedAt ?? Date.now(),
    });
    void persistSnapshot();
  },

  beginStorageSelection: () => {
    set({ phase: 'selecting-storage' });
    void persistSnapshot();
  },

  pause: () => {
    const { phase, abortController } = get();
    if (phase === 'extracting' && abortController) {
      abortController.abort();
      set({ phase: 'paused', abortController: null });
      void persistSnapshot();
    }
  },

  resume: async () => {
    const { phase } = get();
    if (phase !== 'paused') return;

    const controller = new AbortController();
    set({ phase: 'extracting', abortController: controller });
    void persistSnapshot();

    await processQueue(controller);
  },

  retryFailed: async () => {
    console.warn('Retry failed not fully implemented in unified pipeline yet.');
  },

  reset: async () => {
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
      sessionStartedAt: null,
      abortController: null,
    });
    fileSystemService.detach();
    clearImageCache();
    await clearSession();
  },

  /**
   * Pause if running, then return user to the landing page.
   * Persisted state remains in IndexedDB so they can resume next visit.
   */
  shelve: () => {
    const { phase, abortController } = get();
    if (phase === 'extracting' && abortController) {
      abortController.abort();
      set({ phase: 'paused', abortController: null });
    }
    void persistSnapshot();
  },

  hydrate: (snapshot) => {
    set({
      // Resumed sessions always start in 'paused' so the user can review
      // before re-engaging with network requests / file writes.
      phase: snapshot.phase === 'extracting' ? 'paused' : snapshot.phase,
      storageMethod: snapshot.storageMethod,
      cursorIndex: snapshot.cursorIndex,
      totalLinks: snapshot.totalLinks,
      savedPhotos: snapshot.savedPhotos,
      slideshows: snapshot.slideshows,
      skippedVideos: snapshot.skippedVideos,
      failed: snapshot.failed,
      downloaded: snapshot.manifest,
      outputDir: snapshot.outputDir,
      sessionStartedAt: snapshot.sessionStartedAt,
      abortController: null,
    });
  },
}));

/** Snapshot the current session state into IndexedDB. */
async function persistSnapshot(): Promise<void> {
  const ext = useExtractionStore.getState();
  const ing = useIngestionStore.getState();

  // Don't persist a session that hasn't actually started.
  if (ext.phase === 'idle' && ing.parsedLinks.length === 0) return;

  const snapshot: PersistedSession = {
    schemaVersion: 1,
    fileName: ing.fileName,
    sessionStartedAt: ext.sessionStartedAt ?? Date.now(),
    lastActivityAt: Date.now(),
    parsedLinks: ing.parsedLinks,
    phase: ext.phase,
    storageMethod: ext.storageMethod,
    outputDir: ext.outputDir,
    cursorIndex: ext.cursorIndex,
    totalLinks: ext.totalLinks,
    savedPhotos: ext.savedPhotos,
    slideshows: ext.slideshows,
    skippedVideos: ext.skippedVideos,
    failed: ext.failed,
    manifest: ext.downloaded,
  };

  await saveSession(snapshot);
}

async function processQueue(controller: AbortController) {
  const state = useExtractionStore.getState();
  const links = useIngestionStore.getState().parsedLinks;
  let currentIndex = state.cursorIndex;

  const BATCH_SIZE = 10;

  for (let i = currentIndex; i < links.length; i += BATCH_SIZE) {
    if (controller.signal.aborted) break;

    const batch = links.slice(i, i + BATCH_SIZE);
    const batchOffset = i;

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
      controller.signal,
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
        controller.signal,
      );
    }

    if (controller.signal.aborted) break;

    currentIndex = Math.min(i + BATCH_SIZE, links.length);
    useExtractionStore.setState({ cursorIndex: currentIndex });

    // Persist after every batch boundary — survives tab close.
    await persistSnapshot();
  }

  // If completed naturally without abortion
  if (!controller.signal.aborted) {
    await fileSystemService.finalize();
    useExtractionStore.setState({ phase: 'complete' });
    await persistSnapshot();
  }
}
