// ──────────────────────────────────────────────
// TikTok Darkroom — App store
// ──────────────────────────────────────────────
// Holds the loaded source, the ledger, the output folder and the job.
// What's "new", "saved" or "failed" is always derived — never stored twice.

import { create } from 'zustand';
import type {
  Baseline,
  Destination,
  Filters,
  JobState,
  Ledger,
  LoadedSource,
  ParsedLink,
  PostRecord,
} from './types';
import { MISSING_LIST_KEYS_MESSAGE, lastActivityOf, parseExportFile } from './services/parser';
import { collectCreatorPosts } from './services/creatorApi';
import { DEFAULT_FILTERS, mergeRecords, pendingLinks, queueLinks } from './services/ledger';
import {
  FolderWriter,
  ZipBatch,
  ensurePermission,
  folderSupported,
  hasPermission,
  pickFolder,
} from './services/destination';
import { clearLedger, deleteKv, getKv, loadLedger, putRecords, setKv } from './services/storage';
import { runDownloads } from './services/downloader';
import { clearImageCache } from './services/imageCache';

export type View = 'develop' | 'archive';

export interface Thumb {
  key: string;
  url: string;
}

interface RunStats {
  startedAt: number;
  postsFinished: number;
  photos: number;
}

interface AppState {
  booted: boolean;
  view: View;

  ledger: Ledger;
  source: LoadedSource | null;
  filters: Filters;
  loading: boolean;
  loadError: string | null;

  /** Connected, writable output folder. */
  folder: FolderWriter | null;
  /** A folder remembered from a previous visit that needs a click to reconnect. */
  rememberedFolder: FileSystemDirectoryHandle | null;
  /** Post IDs known to be in the connected folder (drives the Photos view). */
  folderPostIds: Set<string>;

  job: (JobState & { finishedAt?: number }) | null;
  running: boolean;
  stopping: boolean;
  current: { id: string; title?: string } | null;
  thumbs: Thumb[];
  stats: RunStats | null;
  /** ZIP posts finished but waiting for their part to be saved. */
  stagedIds: Set<string>;
  notice: string | null;

  boot: () => Promise<void>;
  setView: (v: View) => void;
  /** Drop one or two exports in any order; the newer one becomes the main file. */
  loadExports: (files: File[]) => Promise<void>;
  removeBaseline: () => Promise<void>;
  loadCreator: (handle: string, onProgress?: (scanned: number) => void) => Promise<void>;
  clearSource: () => Promise<void>;
  setFilters: (patch: Partial<Filters>) => void;
  connectFolder: () => Promise<boolean>;
  reconnectFolder: () => Promise<boolean>;
  start: (destination: Destination) => Promise<void>;
  pause: () => void;
  closeJob: () => Promise<void>;
  forgetHistory: () => Promise<void>;
  dismissNotice: () => void;
}

let controller: AbortController | null = null;
type WakeLock = { release: () => Promise<void>; addEventListener?: (t: 'release', f: () => void) => void };
let wakeLock: WakeLock | null = null;

export const useApp = create<AppState>((set, get) => ({
  booted: false,
  view: 'develop',
  ledger: {},
  source: null,
  filters: DEFAULT_FILTERS,
  loading: false,
  loadError: null,
  folder: null,
  rememberedFolder: null,
  folderPostIds: new Set(),
  job: null,
  running: false,
  stopping: false,
  current: null,
  thumbs: [],
  stats: null,
  stagedIds: new Set(),
  notice: null,

  boot: async () => {
    const [ledger, source, filters, job, handle] = await Promise.all([
      loadLedger(),
      getKv('source'),
      getKv('filters'),
      getKv('job'),
      getKv('dirHandle'),
    ]);

    let folder: FolderWriter | null = null;
    let folderPostIds = new Set<string>();
    let merged = ledger;
    if (handle && (await hasPermission(handle))) {
      folder = new FolderWriter(handle);
      const result = await absorbManifest(folder, ledger);
      merged = result.ledger;
      folderPostIds = result.ids;
    }

    set({
      booted: true,
      ledger: merged,
      source,
      filters: filters ?? DEFAULT_FILTERS,
      job,
      folder,
      folderPostIds,
      rememberedFolder: folder ? null : handle,
      notice:
        job && !(job as AppState['job'])?.finishedAt
          ? 'Your last download was interrupted. Nothing was lost — continue whenever you like.'
          : null,
    });
  },

  setView: (view) => set({ view }),

  loadExports: async (files) => {
    if (get().running || files.length === 0) return;
    set({ loading: true, loadError: null });
    try {
      const parsed = await Promise.all(files.map(readExport));
      const current = get().source;

      // Everything we know about: what's loaded plus what was just dropped.
      const pool: ParsedFile[] = [...parsed];
      if (current?.kind === 'export') pool.push(sourceAsParsed(current));
      const unique = dedupeFiles(pool);
      // Newest activity wins; ties go to the bigger file, then the newer file.
      unique.sort(
        (a, b) =>
          b.latestAt - a.latestAt ||
          b.favorites.length + b.likes.length - (a.favorites.length + a.likes.length) ||
          (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0),
      );

      const [main, ...older] = unique;
      const previousBaseline = current?.kind === 'export' ? current.baseline ?? null : null;
      // Older files (including a demoted main file) join any existing baseline.
      const baseline = mergeBaselines(older.map(toBaseline), previousBaseline ? [previousBaseline] : []);

      const source: LoadedSource = {
        kind: 'export',
        fileName: main.fileName,
        handle: main.handle,
        latestAt: main.latestAt,
        favorites: main.favorites,
        likes: main.likes,
        baseline,
      };

      const prev = get().filters;
      let filters: Filters = {
        ...prev,
        includeFavorites: prev.includeFavorites && main.favorites.length > 0,
        includeLikes: prev.includeLikes && main.likes.length > 0,
      };
      if (!filters.includeFavorites && !filters.includeLikes) {
        filters = { ...filters, includeFavorites: main.favorites.length > 0, includeLikes: main.favorites.length === 0 };
      }
      await replaceSource(source, filters);

      if (pool.length > unique.length) {
        set({ notice: 'One of those files is identical to one already loaded, so it was ignored.' });
      }
    } catch (err) {
      set({ loadError: err instanceof Error ? err.message : 'Could not read that file.' });
    } finally {
      set({ loading: false });
    }
  },

  removeBaseline: async () => {
    const { source, running } = get();
    if (running || source?.kind !== 'export') return;
    const next = { ...source, baseline: null };
    set({ source: next });
    await setKv('source', next);
  },

  loadCreator: async (handle, onProgress) => {
    if (get().running) return;
    set({ loading: true, loadError: null });
    try {
      const result = await collectCreatorPosts(handle, {
        maxPosts: 800,
        onProgress: (p) => onProgress?.(p.scanned),
      });
      if (result.links.length === 0) throw new Error(`No public posts found for @${handle}.`);
      await replaceSource(
        { kind: 'creator', handle: handle.replace(/^@/, '').toLowerCase(), links: result.links },
        get().filters,
      );
    } catch (err) {
      set({ loadError: err instanceof Error ? err.message : 'Could not load that creator.' });
    } finally {
      set({ loading: false });
    }
  },

  clearSource: async () => {
    if (get().running) return;
    set({ source: null, job: null, loadError: null, notice: null });
    await Promise.all([deleteKv('source'), deleteKv('job')]);
  },

  setFilters: (patch) => {
    const filters = { ...get().filters, ...patch };
    set({ filters });
    void setKv('filters', filters);
  },

  connectFolder: async () => {
    const handle = await pickFolder();
    if (!handle) return false;
    if (!(await ensurePermission(handle))) {
      set({ notice: 'The browser did not allow writing to that folder. Pick it again and choose “Allow”.' });
      return false;
    }
    await adoptFolder(handle);
    return true;
  },

  reconnectFolder: async () => {
    const handle = get().rememberedFolder;
    if (!handle) return get().connectFolder();
    if (!(await ensurePermission(handle))) return get().connectFolder();
    await adoptFolder(handle);
    return true;
  },

  start: async (destination) => {
    const state = get();
    if (state.running) return;

    if (destination === 'folder' && !state.folder) {
      const ok = await get().reconnectFolder();
      if (!ok) return;
    }

    const queue = pendingLinks(currentLinks(), get().ledger);
    if (queue.length === 0) return;

    const prev = get().job;
    const sameJob = prev && !prev.finishedAt && prev.destination === destination;
    const job: JobState = {
      destination,
      folderName: destination === 'folder' ? get().folder?.name ?? null : null,
      startedAt: sameJob ? prev.startedAt : Date.now(),
      total: sameJob ? Math.max(prev.total, queue.length) : queue.length,
      zipPart: prev?.zipPart ?? 0,
    };
    await setKv('job', job);

    controller = new AbortController();
    revokeThumbs();
    set({
      job,
      running: true,
      stopping: false,
      notice: null,
      current: null,
      thumbs: [],
      stagedIds: new Set(),
      stats: { startedAt: Date.now(), postsFinished: 0, photos: 0 },
    });
    void acquireWakeLock();

    const folder = destination === 'folder' ? get().folder : null;
    const signal = controller.signal;
    let error: unknown = null;

    try {
      await runDownloads({
        signal,
        getLinks: currentLinks,
        getLedger: () => get().ledger,
        folder,
        zip: destination === 'zip' ? new ZipBatch() : null,
        nextZipPart: () => {
          const j = get().job!;
          const updated = { ...j, zipPart: j.zipPart + 1 };
          set({ job: updated });
          void setKv('job', updated);
          return updated.zipPart;
        },
        commit: (records) => commitRecords(records, destination === 'folder'),
        onPostDone: (record, staged) =>
          set((s) => ({
            stats: s.stats && { ...s.stats, postsFinished: s.stats.postsFinished + 1 },
            stagedIds: staged ? new Set(s.stagedIds).add(record.postId) : s.stagedIds,
          })),
        onPostStart: (link, title) => set({ current: { id: link.id, title } }),
        onPhoto: (blob, filename) => {
          // The tray shows one cover slide per post, so frames have time to
          // come into focus instead of being replaced mid-develop.
          const isCover = /_01\.[a-z]+$/.test(filename);
          const url = isCover ? URL.createObjectURL(blob) : null;
          set((s) => {
            const thumbs = url ? [{ key: filename, url }, ...s.thumbs] : s.thumbs;
            if (url) for (const old of thumbs.splice(12)) URL.revokeObjectURL(old.url);
            return { thumbs, stats: s.stats && { ...s.stats, photos: s.stats.photos + 1 } };
          });
        },
      });
    } catch (err) {
      error = err;
      console.error('[run] stopped with error', err);
    }

    const aborted = signal.aborted;
    controller = null;
    void releaseWakeLock();

    let finalJob = get().job;
    if (!aborted && !error && finalJob) {
      finalJob = { ...finalJob, finishedAt: Date.now() };
      await setKv('job', finalJob);
    }
    set({
      running: false,
      stopping: false,
      current: null,
      job: finalJob,
      notice: error
        ? `Downloading stopped: ${error instanceof Error ? error.message : 'unknown error'}. Your progress is saved — press Continue to try again.`
        : null,
    });
  },

  pause: () => {
    if (!controller) return;
    set({ stopping: true });
    controller.abort();
  },

  closeJob: async () => {
    if (get().running) return;
    revokeThumbs();
    set({ job: null, thumbs: [], stats: null, notice: null });
    await deleteKv('job');
  },

  forgetHistory: async () => {
    if (get().running) return;
    await clearLedger();
    set({ ledger: {}, folderPostIds: new Set() });
    // The folder's manifest would otherwise teach the ledger everything again.
    const folder = get().folder;
    if (folder) await folder.writeManifest({});
  },

  dismissNotice: () => set({ notice: null }),
}));

// ── helpers ─────────────────────────────────

function currentLinks(): ParsedLink[] {
  const { source, filters, ledger } = useApp.getState();
  return queueLinks(source, filters, ledger);
}

// ── export files ────────────────────────────

interface ParsedFile {
  fileName: string;
  handle: string | null;
  latestAt: number;
  favorites: ParsedLink[];
  likes: ParsedLink[];
  modifiedAt?: number;
}

async function readExport(file: File): Promise<ParsedFile> {
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    throw new Error(`${file.name} isn't valid JSON. In TikTok, request your data in JSON format.`);
  }
  const parsed = parseExportFile(json);
  if (!parsed.foundFavoriteList && !parsed.foundLikeList) throw new Error(`${file.name}: ${MISSING_LIST_KEYS_MESSAGE}`);
  if (parsed.favorites.length === 0 && parsed.likes.length === 0) {
    throw new Error(`${file.name} has no saved or liked posts.`);
  }
  return {
    fileName: file.name,
    handle: parsed.handle,
    latestAt: lastActivityOf([...parsed.favorites, ...parsed.likes]) || file.lastModified,
    favorites: parsed.favorites,
    likes: parsed.likes,
    modifiedAt: file.lastModified,
  };
}

function sourceAsParsed(source: Extract<LoadedSource, { kind: 'export' }>): ParsedFile {
  return {
    fileName: source.fileName,
    handle: source.handle,
    latestAt: source.latestAt ?? lastActivityOf([...source.favorites, ...source.likes]),
    favorites: source.favorites,
    likes: source.likes,
  };
}

/** Same post IDs = same export, even if renamed. */
function dedupeFiles(files: ParsedFile[]): ParsedFile[] {
  const seen = new Set<string>();
  return files.filter((f) => {
    const key = [...f.favorites, ...f.likes].map((l) => l.id).sort().join(',');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function toBaseline(f: ParsedFile): Baseline {
  return {
    fileName: f.fileName,
    handle: f.handle,
    latestAt: f.latestAt,
    favoriteIds: f.favorites.map((l) => l.id),
    likeIds: f.likes.map((l) => l.id),
  };
}

/** Several older exports combine into one baseline (union of IDs). */
function mergeBaselines(fresh: Baseline[], existing: Baseline[]): Baseline | null {
  const all = [...fresh, ...existing];
  if (all.length === 0) return null;
  if (all.length === 1) return all[0];
  const newest = all.reduce((a, b) => (b.latestAt > a.latestAt ? b : a));
  return {
    fileName: [...new Set(all.flatMap((b) => b.fileName.split(' + ')))].join(' + '),
    handle: newest.handle,
    latestAt: newest.latestAt,
    favoriteIds: [...new Set(all.flatMap((b) => b.favoriteIds))],
    likeIds: [...new Set(all.flatMap((b) => b.likeIds))],
  };
}

async function replaceSource(source: LoadedSource, filters: Filters) {
  const { job } = useApp.getState();
  // A paused job keeps going against the new list; a finished one is closed.
  const keepJob = job && !job.finishedAt ? job : null;
  useApp.setState({ source, filters, job: keepJob });
  await Promise.all([setKv('source', source), setKv('filters', filters), keepJob ? null : deleteKv('job')]);
}

async function commitRecords(records: PostRecord[], inFolder: boolean) {
  if (records.length === 0) return;
  await putRecords(records);
  useApp.setState((s) => {
    const ledger = { ...s.ledger };
    for (const r of records) ledger[r.postId] = r;
    let folderPostIds = s.folderPostIds;
    if (inFolder) {
      folderPostIds = new Set(folderPostIds);
      for (const r of records) if (r.status === 'done') folderPostIds.add(r.postId);
    }
    let stagedIds = s.stagedIds;
    if (stagedIds.size > 0) {
      stagedIds = new Set(stagedIds);
      for (const r of records) stagedIds.delete(r.postId);
    }
    return { ledger, folderPostIds, stagedIds };
  });
}

/** Merge a folder's manifest into the ledger so already-saved posts are skipped. */
async function absorbManifest(folder: FolderWriter, ledger: Ledger) {
  const records = await folder.readManifest();
  const { ledger: merged, changed } = mergeRecords(ledger, records);
  await putRecords(changed).catch(() => undefined);
  const ids = new Set(records.filter((r) => r.status === 'done').map((r) => r.postId));
  return { ledger: merged, ids };
}

async function adoptFolder(handle: FileSystemDirectoryHandle) {
  const folder = new FolderWriter(handle);
  const { ledger, ids } = await absorbManifest(folder, useApp.getState().ledger);
  clearImageCache();
  useApp.setState({ folder, folderPostIds: ids, ledger, rememberedFolder: null });
  await setKv('dirHandle', handle);
}

function revokeThumbs() {
  for (const t of useApp.getState().thumbs) URL.revokeObjectURL(t.url);
}

async function acquireWakeLock() {
  try {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLock> } };
    const lock = (await nav.wakeLock?.request('screen')) ?? null;
    lock?.addEventListener?.('release', () => {
      if (wakeLock === lock) wakeLock = null;
    });
    wakeLock = lock;
  } catch {
    wakeLock = null;
  }
}

async function releaseWakeLock() {
  try {
    await wakeLock?.release();
  } catch {
    /* ignore */
  }
  wakeLock = null;
}

// Wake locks drop when the tab is hidden; take it back when the user returns.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && useApp.getState().running && !wakeLock) {
      void acquireWakeLock();
    }
  });
  window.addEventListener('beforeunload', (e) => {
    if (useApp.getState().running) e.preventDefault();
  });
}

export { folderSupported };
