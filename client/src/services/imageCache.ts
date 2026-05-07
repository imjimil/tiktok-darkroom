// ──────────────────────────────────────────────
// TikTok Darkroom — Lazy Image Blob-URL Cache
// ──────────────────────────────────────────────
// Reads saved images from disk on demand and caches the blob URL for a
// limited working set. When an entry falls out of the LRU window, its
// URL.createObjectURL handle is revoked so the underlying blob can be
// garbage-collected. Without this, a 5,000-image archive holds gigabytes
// of pinned blob memory in the tab.

import { fileSystemService } from './fileSystem';

const MAX_ENTRIES = 60;

interface CacheEntry {
  url: string;
  inflight: Promise<string | null> | null;
}

/**
 * Map preserves insertion order, so we use it as a tiny LRU.
 * Each access deletes + re-inserts to mark "most recently used".
 */
const cache = new Map<string, CacheEntry>();

/**
 * Look up a blob URL for a previously-saved image. Returns null if the
 * file isn't reachable (e.g. ZIP method has already bundled it away).
 */
export async function getImageUrl(filename: string): Promise<string | null> {
  const existing = cache.get(filename);
  if (existing) {
    cache.delete(filename);
    cache.set(filename, existing);
    if (existing.inflight) return existing.inflight;
    return existing.url;
  }

  const inflight = (async () => {
    const blob = await fileSystemService.readImage(filename);
    if (!blob) return null;
    return URL.createObjectURL(blob);
  })();

  const entry: CacheEntry = { url: '', inflight };
  cache.set(filename, entry);

  const url = await inflight;
  if (!url) {
    cache.delete(filename);
    return null;
  }

  entry.url = url;
  entry.inflight = null;
  evictIfNeeded();
  return url;
}

/** Drop the cache (e.g. on session reset). */
export function clearImageCache(): void {
  for (const entry of cache.values()) {
    if (entry.url) URL.revokeObjectURL(entry.url);
  }
  cache.clear();
}

function evictIfNeeded() {
  while (cache.size > MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) break;
    const entry = cache.get(oldestKey);
    cache.delete(oldestKey);
    if (entry?.url) URL.revokeObjectURL(entry.url);
  }
}
