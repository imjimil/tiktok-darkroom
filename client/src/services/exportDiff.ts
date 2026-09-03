// ──────────────────────────────────────────────
// TikTok Darkroom — Export Diff Engine
// ──────────────────────────────────────────────
// Compares a freshly parsed export against the most recent snapshot for
// the same archive identity. The output drives the diff review screen
// and the delta-only extraction queue.

import type {
  DiffResult,
  ExportSnapshot,
  LinkSource,
  LoadedExport,
  ParsedLink,
} from '../types';

export type BaselineKind = 'idb' | 'files' | null;

/**
 * Diff a newly parsed set of links against a stored snapshot.
 * Pass `null` when no prior snapshot exists — every link is treated as new.
 */
export function diffAgainstSnapshot(
  newLinks: ParsedLink[],
  prior: ExportSnapshot | null,
  baselineKind: BaselineKind = prior ? 'idb' : null,
  baselineFileNames: string[] = prior?.fileName ? [prior.fileName] : [],
): DiffResult {
  if (!prior) {
    return {
      added: newLinks.slice().sort((a, b) => b.timestamp - a.timestamp),
      removed: [],
      unchanged: 0,
      previousImportAt: null,
      previousFileName: null,
      baselineKind: null,
      baselineFileNames: [],
    };
  }

  const priorIds = new Set(Object.keys(prior.postIds));
  const newIds = new Set(newLinks.map((l) => l.id));

  const added: ParsedLink[] = [];
  let unchanged = 0;

  for (const link of newLinks) {
    if (priorIds.has(link.id)) {
      unchanged += 1;
    } else {
      added.push(link);
    }
  }

  const removed: string[] = [];
  for (const id of priorIds) {
    if (!newIds.has(id)) removed.push(id);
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
