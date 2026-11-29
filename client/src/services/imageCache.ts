// ──────────────────────────────────────────────
// TikTok Darkroom — Lazy blob-URL cache for saved photos
// ──────────────────────────────────────────────
// Reads files back from the output folder on demand and keeps a small LRU of
// object URLs so a large archive doesn't pin gigabytes of memory.

const MAX_ENTRIES = 120;
const cache = new Map<string, Promise<string | null>>();
const resolved = new Map<string, string>();

export type FileReader = (filename: string) => Promise<Blob | null>;

export function getImageUrl(filename: string, read: FileReader): Promise<string | null> {
  const hit = cache.get(filename);
  if (hit) {
    cache.delete(filename);
    cache.set(filename, hit);
    return hit;
  }
  const pending = read(filename).then((blob) => {
    if (!blob) {
      cache.delete(filename);
      return null;
    }
    const url = URL.createObjectURL(blob);
    resolved.set(filename, url);
    return url;
  });
  cache.set(filename, pending);
  evict();
  return pending;
}

export function clearImageCache(): void {
  for (const url of resolved.values()) URL.revokeObjectURL(url);
  resolved.clear();
  cache.clear();
}

function evict() {
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
    const url = resolved.get(oldest);
    if (url) {
      URL.revokeObjectURL(url);
      resolved.delete(oldest);
    }
  }
}
