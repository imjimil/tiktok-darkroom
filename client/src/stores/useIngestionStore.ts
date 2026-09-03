// ──────────────────────────────────────────────
// TikTok Darkroom — Ingestion Store (Zustand)
// ──────────────────────────────────────────────
// Owns parsed export state, the user's category/time choices, archive
// identity, and the diff against older exports / the previous import.

import { create } from 'zustand';
import type {
  ArchiveIdentity,
  DiffResult,
  ExportSnapshot,
  IngestConfig,
  LoadedExport,
  ParsedLink,
  PersistedSession,
  TimeRange,
} from '../types';
import {
  getParseStats,
  lastActivityOf,
  MISSING_LIST_KEYS_MESSAGE,
  parseExportFile,
  type ParsedExport,
} from '../services/parser';
import { clearSession, deleteSnapshot, loadSnapshot, saveSession, saveSnapshot } from '../services/sessionStore';
import { applyIngestConfig, DEFAULT_INGEST_CONFIG } from '../services/linkFilters';
import {
  buildSnapshot,
  diffAgainstSnapshot,
  fingerprintIds,
  mergeById,
  rankExports,
} from '../services/exportDiff';
import { fileSystemService } from '../services/fileSystem';
import { entriesForArchive } from '../services/manifest';

export type IngestMode = 'export' | 'creator';

interface IngestStats {
  total: number;
  favorites: number;
  likes: number;
}

export type ReuploadKind = 'identical' | 'superset' | 'fresh';

export interface ReuploadState {
  kind: ReuploadKind;
  previousImportAt: number;
  previousFileName: string | null;
  alreadyOnDiskCount: number;
}

export type ReuploadDecision = 'skip-done' | 're-develop' | 'clear';

/** What the extraction queue is about to pull. */
export type QueueScope = 'difference' | 'full' | null;

const EMPTY_DIFF: DiffResult = {
  added: [],
  removed: [],
  unchanged: 0,
  previousImportAt: null,
  previousFileName: null,
  baselineKind: null,
  baselineFileNames: [],
};

interface IngestionState {
  status: 'idle' | 'parsing' | 'parsed' | 'error';
  mode: IngestMode;
  identity: ArchiveIdentity | null;
  favorites: ParsedLink[];
  likes: ParsedLink[];
  rawLinks: ParsedLink[];
  parsedLinks: ParsedLink[];
  ingestConfig: IngestConfig;
  diff: DiffResult | null;
  reuploadState: ReuploadState | null;
  reuploadDecision: ReuploadDecision;
  creatorError: string | null;
  parseError: string | null;
  stats: IngestStats;
  fileName: string | null;
  loadedExports: LoadedExport[];
  priorSnapshot: ExportSnapshot | null;
  idbSnapshot: ExportSnapshot | null;
  handleMismatch: boolean;
  queueScope: QueueScope;

  setMode: (mode: IngestMode) => void;
  ingestFile: (file: File) => Promise<void>;
  ingestFiles: (files: File[]) => Promise<void>;
  addExportFiles: (files: File[]) => Promise<void>;
  removeExport: (id: string) => Promise<void>;
  ingestCreatorLinks: (links: ParsedLink[], handle: string) => Promise<void>;
  setCreatorError: (error: string | null) => void;
  updateConfig: (patch: Partial<IngestConfig>) => void;
  updateTimeRange: (range: TimeRange) => void;
  updateIdentity: (patch: Partial<ArchiveIdentity>) => void;
  setReuploadDecision: (decision: ReuploadDecision) => void;
  setQueueScope: (scope: QueueScope) => void;
  clearData: () => void;
  hardReset: (options?: { wipeDiskManifest?: boolean }) => Promise<void>;
  hydrate: (snapshot: PersistedSession) => void;
}

const EMPTY_STATS: IngestStats = { total: 0, favorites: 0, likes: 0 };

const EMPTY_IDENTITY: ArchiveIdentity = {
  handle: null,
  displayName: null,
  avatarDataUrl: null,
  bio: null,
  exportImportedAt: null,
  exportFileName: null,
};

const IDLE_EXPORT_FIELDS = {
  status: 'idle' as const,
  identity: null,
  favorites: [] as ParsedLink[],
  likes: [] as ParsedLink[],
  rawLinks: [] as ParsedLink[],
  parsedLinks: [] as ParsedLink[],
  ingestConfig: DEFAULT_INGEST_CONFIG,
  diff: null as DiffResult | null,
  reuploadState: null as ReuploadState | null,
  reuploadDecision: 'skip-done' as ReuploadDecision,
  creatorError: null as string | null,
  parseError: null as string | null,
  stats: EMPTY_STATS,
  fileName: null as string | null,
  loadedExports: [] as LoadedExport[],
  priorSnapshot: null as ExportSnapshot | null,
  idbSnapshot: null as ExportSnapshot | null,
  handleMismatch: false,
  queueScope: null as QueueScope,
};

export const useIngestionStore = create<IngestionState>((set, get) => ({
  ...IDLE_EXPORT_FIELDS,
  mode: 'export',

  setMode: (mode) => {
    const state = get();
    if (mode === state.mode) {
      set({ creatorError: null });
      return;
    }
    if (state.identity || state.rawLinks.length > 0) {
      set({ mode, ...IDLE_EXPORT_FIELDS });
      void clearSession();
      return;
    }
    set({ mode, creatorError: null });
  },

  ingestFile: async (file) => {
    await get().ingestFiles([file]);
  },

  ingestFiles: async (files) => {
    if (files.length === 0) return;
    set({
      status: 'parsing',
      parseError: null,
      mode: 'export',
      creatorError: null,
      reuploadState: null,
      reuploadDecision: 'skip-done',
    });
    await loadAndCommit(files, { replace: true });
  },

  addExportFiles: async (files) => {
    if (files.length === 0) return;
    set({ status: 'parsing', parseError: null, mode: 'export', creatorError: null });
    await loadAndCommit(files, { replace: false });
  },

  removeExport: async (id) => {
    const remaining = get().loadedExports.filter((exp) => exp.id !== id);
    if (remaining.length === 0) {
      get().clearData();
      return;
    }
    await commitLoaded(remaining, get().idbSnapshot, get().ingestConfig);
  },

  ingestCreatorLinks: async (links, handle) => {
    if (links.length === 0) {
      set({
        mode: 'creator',
        creatorError: `No posts found for @${handle} in this window. Try widening the time range.`,
      });
      return;
    }

    const identity: ArchiveIdentity = {
      handle,
      displayName: `@${handle}`,
      avatarDataUrl: null,
      bio: null,
      exportImportedAt: Date.now(),
      exportFileName: null,
    };

    const config: IngestConfig = {
      includeFavorites: false,
      includeLikes: false,
      timeRange: get().ingestConfig.timeRange,
    };

    set({
      mode: 'creator',
      status: 'parsed',
      identity,
      favorites: [],
      likes: [],
      rawLinks: links,
      parsedLinks: applyCreatorFilter(links, config.timeRange),
      ingestConfig: config,
      diff: { ...EMPTY_DIFF, added: links },
      reuploadState: null,
      reuploadDecision: 'skip-done',
      creatorError: null,
      stats: { total: links.length, favorites: 0, likes: 0 },
      fileName: null,
      parseError: null,
      loadedExports: [],
      priorSnapshot: null,
      idbSnapshot: null,
      handleMismatch: false,
    });

    await persistFreshSession();
  },

  setCreatorError: (error) => set({ creatorError: error }),

  setReuploadDecision: (decision) => set({ reuploadDecision: decision }),

  setQueueScope: (scope) => set({ queueScope: scope }),

  updateConfig: (patch) => {
    const cfg = { ...get().ingestConfig, ...patch };
    const { favorites, likes, rawLinks, mode, loadedExports, idbSnapshot } = get();
    const filtered = mode === 'creator'
      ? applyCreatorFilter(rawLinks, cfg.timeRange)
      : applyIngestConfig(favorites, likes, cfg);

    if (mode !== 'export' || loadedExports.length === 0) {
      set({ ingestConfig: cfg, parsedLinks: filtered });
      return;
    }

    const derived = deriveFromExports(loadedExports, cfg, idbSnapshot);
    set({
      ingestConfig: cfg,
      parsedLinks: derived.parsedLinks,
      diff: derived.diff,
      priorSnapshot: derived.priorSnapshot,
    });
  },

  updateTimeRange: (range) => {
    get().updateConfig({ timeRange: range });
  },

  updateIdentity: (patch) => {
    const existing = get().identity ?? EMPTY_IDENTITY;
    set({ identity: { ...existing, ...patch } });
  },

  clearData: () => {
    set({ mode: 'export', ...IDLE_EXPORT_FIELDS });
    void clearSession();
  },

  hardReset: async ({ wipeDiskManifest = false }: { wipeDiskManifest?: boolean } = {}) => {
    const handle = get().identity?.handle ?? null;
    set({ mode: 'export', ...IDLE_EXPORT_FIELDS });
    await clearSession();
    await deleteSnapshot(handle);

    if (wipeDiskManifest) {
      try {
        await fileSystemService.writeDiskManifest(EMPTY_IDENTITY, []);
      } catch (err) {
        console.warn('[hardReset] could not wipe disk manifest', err);
      }
    }
  },

  hydrate: (session) => {
    set({
      status: session.rawLinks.length > 0 ? 'parsed' : 'idle',
      mode: 'export',
      identity: session.identity,
      favorites: session.rawLinks.filter((l) => l.source === 'favorites'),
      likes: session.rawLinks.filter((l) => l.source === 'likes'),
      rawLinks: session.rawLinks,
      parsedLinks: session.parsedLinks,
      ingestConfig: session.ingestConfig,
      stats: {
        total: session.rawLinks.length,
        favorites: session.rawLinks.filter((l) => l.source === 'favorites').length,
        likes: session.rawLinks.filter((l) => l.source === 'likes').length,
      },
      fileName: session.fileName,
      diff: null,
      parseError: null,
      loadedExports: [],
      priorSnapshot: null,
      idbSnapshot: null,
      handleMismatch: false,
    });
  },
}));

async function loadAndCommit(
  files: File[],
  { replace }: { replace: boolean },
): Promise<void> {
  const existing = replace ? [] : useIngestionStore.getState().loadedExports;
  const existingFingerprints = new Set(existing.map((exp) => exp.fingerprint));
  const parsed: LoadedExport[] = [...existing];
  const errors: string[] = [];
  let sawMissingLists = false;
  let sawEmptyLists = false;

  for (const file of files) {
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const result: ParsedExport = parseExportFile(json, file.name);

      if (!result.foundFavoriteList && !result.foundLikeList) {
        sawMissingLists = true;
        continue;
      }
      if (result.favorites.length === 0 && result.likes.length === 0) {
        sawEmptyLists = true;
        continue;
      }

      const loaded = toLoadedExport(result, file);
      if (existingFingerprints.has(loaded.fingerprint)) continue;
      existingFingerprints.add(loaded.fingerprint);
      parsed.push(loaded);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse file';
      errors.push(`${file.name}: ${message}`);
    }
  }

  if (parsed.length === 0) {
    const parseError = sawMissingLists
      ? MISSING_LIST_KEYS_MESSAGE
      : sawEmptyLists
        ? 'No saved or liked videos found in this export. Make sure you requested the JSON format and that you have saved or liked content.'
        : errors[0]
          ? `Parse error: ${errors[0]}`
          : 'No usable TikTok export in those files.';
    useIngestionStore.setState({
      status: replace ? 'error' : useIngestionStore.getState().status,
      parseError,
    });
    return;
  }

  let idbSnapshot = replace ? null : useIngestionStore.getState().idbSnapshot;
  const latestHandle = rankExports(parsed).latest.identity.handle;
  if (replace || !idbSnapshot) {
    idbSnapshot = await loadSnapshot(latestHandle);
  }

  const config = useIngestionStore.getState().ingestConfig;
  await commitLoaded(parsed, idbSnapshot, config, errors);
}

async function commitLoaded(
  loadedExports: LoadedExport[],
  idbSnapshot: ExportSnapshot | null,
  config: IngestConfig,
  extraErrors: string[] = [],
): Promise<void> {
  const derived = deriveFromExports(loadedExports, config, idbSnapshot);
  const alreadyOnDiskCount = await countLocalDownloads(derived.identity.handle);

  let reuploadState: ReuploadState | null = null;
  if (idbSnapshot) {
    const sameFingerprint = idbSnapshot.fingerprint === derived.nextSnapshot.fingerprint;
    const isSuperset = derived.diff.unchanged > 0 && derived.diff.added.length > 0;
    if (sameFingerprint) {
      reuploadState = {
        kind: 'identical',
        previousImportAt: idbSnapshot.importedAt,
        previousFileName: idbSnapshot.fileName,
        alreadyOnDiskCount,
      };
    } else if (isSuperset || alreadyOnDiskCount > 0) {
      reuploadState = {
        kind: 'superset',
        previousImportAt: idbSnapshot.importedAt,
        previousFileName: idbSnapshot.fileName,
        alreadyOnDiskCount,
      };
    }
  } else if (alreadyOnDiskCount > 0) {
    reuploadState = {
      kind: 'superset',
      previousImportAt: 0,
      previousFileName: null,
      alreadyOnDiskCount,
    };
  }

  useIngestionStore.setState({
    status: 'parsed',
    mode: 'export',
    identity: derived.identity,
    favorites: derived.favorites,
    likes: derived.likes,
    rawLinks: derived.rawLinks,
    parsedLinks: derived.parsedLinks,
    stats: derived.stats,
    fileName: derived.fileName,
    diff: derived.diff,
    priorSnapshot: derived.priorSnapshot,
    idbSnapshot,
    loadedExports,
    handleMismatch: derived.handleMismatch,
    reuploadState,
    reuploadDecision: 'skip-done',
    parseError: extraErrors.length > 0 ? extraErrors.join(' ') : null,
    creatorError: null,
  });

  await saveSnapshot(derived.nextSnapshot);
  await persistFreshSession();
}

function deriveFromExports(
  loadedExports: LoadedExport[],
  config: IngestConfig,
  idbSnapshot: ExportSnapshot | null,
) {
  const { latest, baselines } = rankExports(loadedExports);
  const favorites = latest.favorites;
  const likes = latest.likes;
  const rawLinks = mergeRawFrom(favorites, likes);
  const parsedLinks = applyIngestConfig(favorites, likes, config);
  const stats = getParseStats({
    identity: latest.identity,
    favorites,
    likes,
    foundFavoriteList: true,
    foundLikeList: true,
  });

  const handles = new Set(
    loadedExports.map((exp) => exp.identity.handle).filter((h): h is string => !!h),
  );

  const { prior, baselineKind, baselineFileNames } = buildPrior(
    latest,
    baselines,
    config,
    idbSnapshot,
  );
  const diff = diffAgainstSnapshot(parsedLinks, prior, baselineKind, baselineFileNames);

  const fullSet = applyIngestConfig(favorites, likes, {
    includeFavorites: true,
    includeLikes: true,
    timeRange: { preset: 'all' },
  });
  const nextSnapshot = buildSnapshot(fullSet, latest.identity.handle, latest.fileName);

  return {
    identity: {
      ...latest.identity,
      exportFileName: loadedExports.map((exp) => exp.fileName).join(', '),
    },
    favorites,
    likes,
    rawLinks,
    parsedLinks,
    stats,
    fileName: loadedExports.map((exp) => exp.fileName).join(', '),
    diff,
    priorSnapshot: prior,
    nextSnapshot,
    handleMismatch: handles.size > 1,
  };
}

function buildPrior(
  latest: LoadedExport,
  baselines: LoadedExport[],
  config: IngestConfig,
  idbSnapshot: ExportSnapshot | null,
): {
  prior: ExportSnapshot | null;
  baselineKind: DiffResult['baselineKind'];
  baselineFileNames: string[];
} {
  if (baselines.length > 0) {
    const fav = mergeById(baselines.map((b) => b.favorites));
    const likes = mergeById(baselines.map((b) => b.likes));
    const filtered = applyIngestConfig(fav, likes, config);
    const names = baselines.map((b) => b.fileName);
    const prior = buildSnapshot(filtered, latest.identity.handle, names.join(', '));
    return { prior, baselineKind: 'files', baselineFileNames: names };
  }

  if (idbSnapshot && idbSnapshot.fingerprint !== latest.fingerprint) {
    return {
      prior: idbSnapshot,
      baselineKind: 'idb',
      baselineFileNames: idbSnapshot.fileName ? [idbSnapshot.fileName] : [],
    };
  }

  return { prior: null, baselineKind: null, baselineFileNames: [] };
}

function toLoadedExport(parsed: ParsedExport, file: File): LoadedExport {
  const all = [...parsed.favorites, ...parsed.likes];
  const fingerprint = fingerprintIds(all.map((l) => l.id));
  return {
    id: `${file.name}::${file.lastModified}::${fingerprint}`,
    fileName: file.name,
    lastModified: file.lastModified,
    identity: parsed.identity,
    favorites: parsed.favorites,
    likes: parsed.likes,
    lastActivityAt: lastActivityOf(all),
    fingerprint,
  };
}

function mergeRawFrom(favorites: ParsedLink[], likes: ParsedLink[]): ParsedLink[] {
  return mergeById([favorites, likes]);
}

function applyCreatorFilter(links: ParsedLink[], range: TimeRange): ParsedLink[] {
  return applyIngestConfig(links, [], {
    includeFavorites: true,
    includeLikes: false,
    timeRange: range,
  }).map((l) => ({ ...l, source: 'creator' as const }));
}

async function countLocalDownloads(handle: string | null): Promise<number> {
  try {
    const manifest = await fileSystemService.readDiskManifest();
    if (!manifest) return 0;
    return entriesForArchive(manifest.entries, handle).length;
  } catch {
    return 0;
  }
}

async function persistFreshSession(): Promise<void> {
  const state = useIngestionStore.getState();
  if (!state.identity) return;

  const snapshot: PersistedSession = {
    schemaVersion: 2,
    fileName: state.fileName,
    sessionStartedAt: Date.now(),
    lastActivityAt: Date.now(),
    identity: state.identity,
    ingestConfig: state.ingestConfig,
    parsedLinks: state.parsedLinks,
    rawLinks: state.rawLinks,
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
}
