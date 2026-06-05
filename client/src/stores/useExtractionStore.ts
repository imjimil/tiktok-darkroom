import { create } from 'zustand';
import type {
  DownloadedImage,
  ExtractionPhase,
  FailedItem,
  ParsedLink,
  PersistedDownload,
  PersistedSession,
  SlideshowItem,
} from '../types';
import { identifySlideshows, downloadSlideshowImages } from '../services/extractionQueue';
import { fileSystemService } from '../services/fileSystem';
import { useIngestionStore } from './useIngestionStore';
import { saveSession, clearSession, saveDirHandle, deleteSnapshot } from '../services/sessionStore';
import { clearImageCache } from '../services/imageCache';
import { downloadedPostIds, entriesForArchive } from '../services/manifest';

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
  hydrateManifest: (entries: PersistedDownload[]) => void;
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

    // Decide what to seed from the existing on-disk manifest based on the
    // user's re-upload decision and scope it to the current archive handle.
    const ingest = useIngestionStore.getState();
    const decision = ingest.reuploadDecision;
    const handle = ingest.identity?.handle ?? null;

    if (decision === 'clear') {
      // Wipe everything for this archive before extracting.
      await deleteSnapshot(handle);
      await fileSystemService.writeDiskManifest(
        ingest.identity ?? { handle: null, displayName: null, avatarDataUrl: null, bio: null, exportImportedAt: null, exportFileName: null },
        [],
      );
    }

    let seededManifest: PersistedDownload[] = [];
    if (decision === 'skip-done') {
      const existing = await fileSystemService.readDiskManifest();
      seededManifest = entriesForArchive(existing?.entries ?? [], handle);
    }

    const controller = new AbortController();
    set({
      phase: 'extracting',
      abortController: controller,
      cursorIndex: 0,
      savedPhotos: seededManifest.length,
      slideshows: [],
      skippedVideos: [],
      failed: [],
      downloaded: seededManifest,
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

  /** Replace the in-memory manifest with one read from disk (resume flow). */
  hydrateManifest: (entries: PersistedDownload[]) => {
    set({
      downloaded: entries,
      savedPhotos: Math.max(get().savedPhotos, entries.length),
    });
  },
}));

/** Snapshot the current session state into IndexedDB. */
async function persistSnapshot(): Promise<void> {
  const ext = useExtractionStore.getState();
  const ing = useIngestionStore.getState();

  if (ext.phase === 'idle' && ing.parsedLinks.length === 0) return;
  if (!ing.identity) return;

  const snapshot: PersistedSession = {
    schemaVersion: 2,
    fileName: ing.fileName,
    sessionStartedAt: ext.sessionStartedAt ?? Date.now(),
    lastActivityAt: Date.now(),
    identity: ing.identity,
    ingestConfig: ing.ingestConfig,
    parsedLinks: ing.parsedLinks,
    rawLinks: ing.rawLinks,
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
  const alreadyOnDisk = downloadedPostIds(state.downloaded);

  for (let i = currentIndex; i < links.length; i += BATCH_SIZE) {
    if (controller.signal.aborted) break;

    const rawBatch = links.slice(i, i + BATCH_SIZE);
    const batchOffset = i;

    // Skip post IDs already saved to disk (resumed runs, incremental imports,
    // creator lookups overlapping the user's own bookmarks).
    const skipCount = rawBatch.filter((l) => alreadyOnDisk.has(l.id)).length;
    const batch: ParsedLink[] = rawBatch.filter((l) => !alreadyOnDisk.has(l.id));

    if (skipCount > 0) {
      useExtractionStore.setState((s) => ({
        cursorIndex: Math.max(s.cursorIndex, batchOffset + skipCount),
      }));
    }

    if (batch.length === 0) {
      currentIndex = Math.min(i + BATCH_SIZE, links.length);
      useExtractionStore.setState({ cursorIndex: currentIndex });
      continue;
    }

    const identResult = await identifySlideshows(
      batch,
      (update) => {
        useExtractionStore.setState((s) => ({
          cursorIndex: Math.max(s.cursorIndex, batchOffset + skipCount + update.current),
          slideshows: update.result?.slideshow ? [...s.slideshows, update.result.slideshow] : s.slideshows,
          skippedVideos: update.result?.type === 'video' ? [...s.skippedVideos, update.item || ''] : s.skippedVideos,
          failed: update.result?.failed ? [...s.failed, update.result.failed] : s.failed,
        }));
      },
      controller.signal,
    );

    if (controller.signal.aborted) break;

    if (identResult.slideshows.length > 0) {
      const archiveHandle = useIngestionStore.getState().identity?.handle ?? null;
      await downloadSlideshowImages(
        identResult.slideshows,
        (update) => {
          if (update.result?.downloaded) {
            alreadyOnDisk.add(update.result.downloaded.postId);
          }
          useExtractionStore.setState((s) => ({
            savedPhotos: s.savedPhotos + (update.result?.downloaded ? 1 : 0),
            downloaded: update.result?.downloaded ? [...s.downloaded, update.result.downloaded] : s.downloaded,
            failed: update.result?.failed ? [...s.failed, update.result.failed] : s.failed,
          }));
        },
        controller.signal,
        archiveHandle,
      );
    }

    if (controller.signal.aborted) break;

    currentIndex = Math.min(i + BATCH_SIZE, links.length);
    useExtractionStore.setState({ cursorIndex: currentIndex });

    await persistSnapshot();
    await flushManifestToDisk();
  }

  if (!controller.signal.aborted) {
    await fileSystemService.finalize();
    useExtractionStore.setState({ phase: 'complete' });
    await persistSnapshot();
    await flushManifestToDisk();
  }
}

async function flushManifestToDisk(): Promise<void> {
  const identity = useIngestionStore.getState().identity;
  if (!identity) return;
  await fileSystemService.writeDiskManifest(identity, useExtractionStore.getState().downloaded);
}
