// ──────────────────────────────────────────────
// TikTok Darkroom — Ingestion Store (Zustand)
// ──────────────────────────────────────────────
// Owns parsed export state, the user's category/time choices, archive
// identity, and the diff against the previous import.

import { create } from 'zustand';
import type {
  ArchiveIdentity,
  DiffResult,
  IngestConfig,
  ParsedLink,
  PersistedSession,
  TimeRange,
} from '../types';
import { getParseStats, parseExportFile, type ParsedExport } from '../services/parser';
import { clearSession, deleteSnapshot, loadSnapshot, saveSession, saveSnapshot } from '../services/sessionStore';
import { applyIngestConfig, DEFAULT_INGEST_CONFIG } from '../services/linkFilters';
import { buildSnapshot, diffAgainstSnapshot } from '../services/exportDiff';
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

interface IngestionState {
  status: 'idle' | 'parsing' | 'parsed' | 'error';
  mode: IngestMode;
  identity: ArchiveIdentity | null;
  favorites: ParsedLink[];
  likes: ParsedLink[];
  rawLinks: ParsedLink[];           // Filter input (favorites ∪ likes ∪ creator)
  parsedLinks: ParsedLink[];        // After applyIngestConfig
  ingestConfig: IngestConfig;
  diff: DiffResult | null;
  reuploadState: ReuploadState | null;
  reuploadDecision: ReuploadDecision;
  creatorError: string | null;
  parseError: string | null;
  stats: IngestStats;
  fileName: string | null;

  // Actions
  setMode: (mode: IngestMode) => void;
  ingestFile: (file: File) => Promise<void>;
  ingestCreatorLinks: (links: ParsedLink[], handle: string) => Promise<void>;
  setCreatorError: (error: string | null) => void;
  updateConfig: (patch: Partial<IngestConfig>) => void;
  updateTimeRange: (range: TimeRange) => void;
  updateIdentity: (patch: Partial<ArchiveIdentity>) => void;
  setReuploadDecision: (decision: ReuploadDecision) => void;
  clearData: () => void;
  /** Wipe everything for this archive: in-memory state + IDB session + IDB
   *  snapshot for the current handle + (optionally) the on-disk manifest. */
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

export const useIngestionStore = create<IngestionState>((set, get) => ({
  status: 'idle',
  mode: 'export',
  identity: null,
  favorites: [],
  likes: [],
  rawLinks: [],
  parsedLinks: [],
  ingestConfig: DEFAULT_INGEST_CONFIG,
  diff: null,
  reuploadState: null,
  reuploadDecision: 'skip-done',
  creatorError: null,
  parseError: null,
  stats: EMPTY_STATS,
  fileName: null,

  setMode: (mode) => {
    const state = get();
    if (mode === state.mode) {
      set({ creatorError: null });
      return;
    }
    // Switching ingest source after data is loaded would otherwise strand the
    // user on a stale configure/review step. Wipe the loaded state so they
    // start fresh in the new source — but don't touch the saved snapshot or
    // disk manifest (those persist across sessions).
    if (state.identity || state.rawLinks.length > 0) {
      set({
        mode,
        status: 'idle',
        identity: null,
        favorites: [],
        likes: [],
        rawLinks: [],
        parsedLinks: [],
        ingestConfig: DEFAULT_INGEST_CONFIG,
        diff: null,
        reuploadState: null,
        reuploadDecision: 'skip-done',
        creatorError: null,
        parseError: null,
        stats: EMPTY_STATS,
        fileName: null,
      });
      void clearSession();
      return;
    }
    set({ mode, creatorError: null });
  },

  ingestFile: async (file: File) => {
    set({
      status: 'parsing',
      parseError: null,
      fileName: file.name,
      mode: 'export',
      creatorError: null,
      reuploadState: null,
      reuploadDecision: 'skip-done',
    });

    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const parsed: ParsedExport = parseExportFile(json, file.name);

      if (parsed.favorites.length === 0 && parsed.likes.length === 0) {
        set({
          status: 'error',
          parseError:
            'No saved or liked videos found in this export. Make sure you requested the JSON format and that you have saved or liked content.',
          favorites: [],
          likes: [],
          rawLinks: [],
          parsedLinks: [],
          stats: EMPTY_STATS,
        });
        return;
      }

      const stats = getParseStats(parsed);
      const identity = parsed.identity;

      const prior = await loadSnapshot(identity.handle);
      const config = get().ingestConfig;
      const rawLinks = mergeRaw(parsed);
      const filtered = applyIngestConfig(parsed.favorites, parsed.likes, config);
      const diff = diffAgainstSnapshot(filtered, prior);

      // Build the future-facing snapshot (everything in the new file) so we
      // can both persist it AND compare its fingerprint to the prior one.
      const fullSet = applyIngestConfig(parsed.favorites, parsed.likes, {
        includeFavorites: true,
        includeLikes: true,
        timeRange: { preset: 'all' },
      });
      const nextSnapshot = buildSnapshot(fullSet, identity.handle, file.name);

      // Detect re-upload: identical fingerprint OR strict superset of prior.
      let reuploadState: ReuploadState | null = null;
      const alreadyOnDiskCount = await countLocalDownloads(identity.handle);
      if (prior) {
        const sameFingerprint = prior.fingerprint === nextSnapshot.fingerprint;
        const isSuperset = diff.unchanged > 0 && diff.added.length > 0;
        if (sameFingerprint) {
          reuploadState = {
            kind: 'identical',
            previousImportAt: prior.importedAt,
            previousFileName: prior.fileName,
            alreadyOnDiskCount,
          };
        } else if (isSuperset || alreadyOnDiskCount > 0) {
          reuploadState = {
            kind: 'superset',
            previousImportAt: prior.importedAt,
            previousFileName: prior.fileName,
            alreadyOnDiskCount,
          };
        }
      }

      set({
        status: 'parsed',
        identity,
        favorites: parsed.favorites,
        likes: parsed.likes,
        rawLinks,
        parsedLinks: filtered,
        stats,
        diff,
        reuploadState,
        reuploadDecision: 'skip-done',
      });

      await saveSnapshot(nextSnapshot);
      await persistFreshSession();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse file';
      set({
        status: 'error',
        parseError: `Parse error: ${message}`,
        favorites: [],
        likes: [],
        rawLinks: [],
        parsedLinks: [],
      });
    }
  },

  ingestCreatorLinks: async (links, handle) => {
    // Empty result — keep status as-is and surface a clear error.
    // Critically, do NOT flip status to 'parsed' or the UI thinks success.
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
      diff: { added: links, removed: [], unchanged: 0, previousImportAt: null, previousFileName: null },
      reuploadState: null,
      reuploadDecision: 'skip-done',
      creatorError: null,
      stats: { total: links.length, favorites: 0, likes: 0 },
      fileName: null,
      parseError: null,
    });

    await persistFreshSession();
  },

  setCreatorError: (error) => set({ creatorError: error }),

  setReuploadDecision: (decision) => set({ reuploadDecision: decision }),

  updateConfig: (patch) => {
    const cfg = { ...get().ingestConfig, ...patch };
    const { favorites, likes, rawLinks, mode, identity } = get();
    const filtered = mode === 'creator'
      ? applyCreatorFilter(rawLinks, cfg.timeRange)
      : applyIngestConfig(favorites, likes, cfg);

    set({
      ingestConfig: cfg,
      parsedLinks: filtered,
    });

    if (mode === 'export' && identity) {
      void recomputeDiff(filtered, identity.handle, get().diff);
    }
  },

  updateTimeRange: (range) => {
    get().updateConfig({ timeRange: range });
  },

  updateIdentity: (patch) => {
    const existing = get().identity ?? EMPTY_IDENTITY;
    const next = { ...existing, ...patch };
    set({ identity: next });
  },

  clearData: () => {
    set({
      status: 'idle',
      mode: 'export',
      identity: null,
      favorites: [],
      likes: [],
      rawLinks: [],
      parsedLinks: [],
      ingestConfig: DEFAULT_INGEST_CONFIG,
      diff: null,
      reuploadState: null,
      reuploadDecision: 'skip-done',
      creatorError: null,
      parseError: null,
      stats: EMPTY_STATS,
      fileName: null,
    });
    void clearSession();
  },

  /**
   * Total reset for the user's "start over" affordance. Wipes IDB session,
   * the diff snapshot for the current handle, and (when requested) the
   * on-disk manifest so the next import is treated as fresh.
   */
  hardReset: async ({ wipeDiskManifest = false }: { wipeDiskManifest?: boolean } = {}) => {
    const handle = get().identity?.handle ?? null;

    set({
      status: 'idle',
      mode: 'export',
      identity: null,
      favorites: [],
      likes: [],
      rawLinks: [],
      parsedLinks: [],
      ingestConfig: DEFAULT_INGEST_CONFIG,
      diff: null,
      reuploadState: null,
      reuploadDecision: 'skip-done',
      creatorError: null,
      parseError: null,
      stats: EMPTY_STATS,
      fileName: null,
    });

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
    });
  },
}));

function mergeRaw(parsed: ParsedExport): ParsedLink[] {
  const seen = new Set<string>();
  const out: ParsedLink[] = [];
  for (const link of parsed.favorites) {
    if (seen.has(link.id)) continue;
    seen.add(link.id);
    out.push(link);
  }
  for (const link of parsed.likes) {
    if (seen.has(link.id)) continue;
    seen.add(link.id);
    out.push(link);
  }
  return out;
}

function applyCreatorFilter(links: ParsedLink[], range: TimeRange): ParsedLink[] {
  return applyIngestConfig(links, [], {
    includeFavorites: true, // treat all creator links as "in"
    includeLikes: false,
    timeRange: range,
  }).map((l) => ({ ...l, source: 'creator' as const }));
}

async function recomputeDiff(
  filtered: ParsedLink[],
  handle: string | null,
  prev: DiffResult | null,
): Promise<void> {
  const prior = await loadSnapshot(handle);
  const diff = diffAgainstSnapshot(filtered, prior);
  // Avoid pointless re-renders if the result is identical to the prior diff.
  if (prev && prev.added.length === diff.added.length && prev.unchanged === diff.unchanged) return;
  useIngestionStore.setState({ diff });
}

/**
 * Persist a fresh session so the parsed file alone survives reload — even
 * before extraction begins.
 */
/** How many entries are already on disk for this handle? Best-effort:
 * returns 0 if no directory has been chosen yet or the manifest is missing. */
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
