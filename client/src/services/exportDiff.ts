// ──────────────────────────────────────────────
// TikTok Darkroom — Export Diff Engine
// ──────────────────────────────────────────────
// Compares a freshly parsed export against the most recent snapshot for
// the same archive identity. The output drives the diff review screen
// and the delta-only extraction queue.

import type {
  DiffResult,
  ExportSnapshot,
  IngestConfig,
  LinkSource,
  LoadedExport,
  ParsedLink,
} from '../types';
import { applyIngestConfig } from './linkFilters';
import { toTimestamp } from './parser';

export type BaselineKind = 'idb' | 'files' | null;

/**
 * Diff a newly parsed set of links against a stored snapshot.
 * Pass `null` when no prior snapshot exists — every link is treated as new.
 *
 * Matching is by post ID only. Both sides should already be filtered with
 * the same Film Gate config (favorites / likes / time window) so a
 * favorites-only compare does not treat excluded likes as "removed".
 */
export function diffAgainstSnapshot(
  newLinks: ParsedLink[],
  prior: ExportSnapshot | null,
  baselineKind: BaselineKind = prior ? 'idb' : null,
  baselineFileNames: string[] = prior?.fileName ? [prior.fileName] : [],
): DiffResult {
  if (!prior) {
    return {
      added: dedupeLinks(newLinks).sort((a, b) => b.timestamp - a.timestamp),
      removed: [],
      unchanged: 0,
      previousImportAt: null,
      previousFileName: null,
      baselineKind: null,
      baselineFileNames: [],
    };
  }

  const priorIds = new Set(Object.keys(prior.postIds));
  const seenNew = new Set<string>();
  const added: ParsedLink[] = [];
  let unchanged = 0;

  for (const link of newLinks) {
    if (seenNew.has(link.id)) continue;
    seenNew.add(link.id);

    if (priorIds.has(link.id)) {
      unchanged += 1;
    } else {
      added.push(link);
    }
  }

  const removed: string[] = [];
  for (const id of priorIds) {
    if (!seenNew.has(id)) removed.push(id);
  }

  return {
    added: added.sort((a, b) => b.timestamp - a.timestamp),
    removed,
    unchanged,
    previousImportAt: prior.importedAt,
    previousFileName: prior.fileName,
    baselineKind,
    baselineFileNames,
  };
}

/**
 * Newest export = latest activity date inside the file. Ties break on
 * post count, then the file's lastModified.
 */
export function rankExports(exports: LoadedExport[]): {
  latest: LoadedExport;
  baselines: LoadedExport[];
} {
  const sorted = exports.slice().sort((a, b) => {
    if (b.lastActivityAt !== a.lastActivityAt) return b.lastActivityAt - a.lastActivityAt;
    const aCount = a.favorites.length + a.likes.length;
    const bCount = b.favorites.length + b.likes.length;
    if (bCount !== aCount) return bCount - aCount;
    return b.lastModified - a.lastModified;
  });
  const [latest, ...baselines] = sorted;
  return { latest, baselines };
}

/** Union by post ID; earlier entries win. */
export function mergeById(groups: ParsedLink[][]): ParsedLink[] {
  const seen = new Set<string>();
  const out: ParsedLink[] = [];
  for (const group of groups) {
    for (const link of group) {
      if (seen.has(link.id)) continue;
      seen.add(link.id);
      out.push(link);
    }
  }
  return out;
}

/**
 * Build the baseline snapshot used for diffing.
 *
 * Preference order:
 *  1. Older export files dropped alongside the latest (filtered by config)
 *  2. Last IDB snapshot for the same handle (also filtered by config)
 *  3. None — first import / identical fingerprint
 *
 * Filtering both paths the same way is what makes favorites-only (and
 * time-windowed) compares correct: likes and out-of-window posts must not
 * appear as "removed".
 */
export function buildPrior(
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

  if (
    idbSnapshot &&
    handlesMatch(idbSnapshot.handle, latest.identity.handle) &&
    idbSnapshot.fingerprint !== latest.fingerprint
  ) {
    const prior = filterSnapshot(idbSnapshot, config);
    return {
      prior,
      baselineKind: 'idb',
      baselineFileNames: idbSnapshot.fileName ? [idbSnapshot.fileName] : [],
    };
  }

  return { prior: null, baselineKind: null, baselineFileNames: [] };
}

/**
 * Narrow a stored snapshot to the active Film Gate config so IDB baselines
 * behave like file baselines. Preserves importedAt / fileName / handle.
 */
export function filterSnapshot(
  snapshot: ExportSnapshot,
  config: IngestConfig,
): ExportSnapshot {
  const { favorites, likes } = snapshotToSourceLists(snapshot);
  const filtered = applyIngestConfig(favorites, likes, config);
  const next = buildSnapshot(filtered, snapshot.handle, snapshot.fileName);
  return {
    ...next,
    importedAt: snapshot.importedAt,
  };
}

/**
 * Capture a snapshot of the current parse — stored to IDB so the next
 * import can diff against it.
 */
export function buildSnapshot(
  links: ParsedLink[],
  handle: string | null,
  fileName: string,
): ExportSnapshot {
  const postIds: Record<string, { date: string; source: LinkSource }> = {};
  for (const link of links) {
    // First write wins so favorites keep precedence when an ID appears twice.
    if (postIds[link.id]) continue;
    postIds[link.id] = { date: link.date, source: link.source };
  }
  return {
    fingerprint: fingerprintIds(Object.keys(postIds)),
    importedAt: Date.now(),
    fileName,
    handle,
    postIds,
  };
}

/**
 * Cheap, deterministic fingerprint of a sorted id list. Not cryptographic
 * — just enough to detect "same export uploaded twice".
 */
export function fingerprintIds(ids: string[]): string {
  const sorted = ids.slice().sort();
  let hash = 0;
  for (const id of sorted) {
    for (let i = 0; i < id.length; i++) {
      hash = (hash * 31 + id.charCodeAt(i)) | 0;
    }
  }
  return `${sorted.length}:${(hash >>> 0).toString(16)}`;
}

export function handlesMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  return (a ?? null) === (b ?? null);
}

function snapshotToSourceLists(snapshot: ExportSnapshot): {
  favorites: ParsedLink[];
  likes: ParsedLink[];
} {
  const favorites: ParsedLink[] = [];
  const likes: ParsedLink[] = [];

  for (const [id, meta] of Object.entries(snapshot.postIds)) {
    const link: ParsedLink = {
      id,
      url: '',
      date: meta.date,
      timestamp: toTimestamp(meta.date),
      source: meta.source,
    };
    if (meta.source === 'favorites') favorites.push(link);
    else if (meta.source === 'likes') likes.push(link);
  }

  return { favorites, likes };
}

function dedupeLinks(links: ParsedLink[]): ParsedLink[] {
  const seen = new Set<string>();
  const out: ParsedLink[] = [];
  for (const link of links) {
    if (seen.has(link.id)) continue;
    seen.add(link.id);
    out.push(link);
  }
  return out;
}
