// ──────────────────────────────────────────────
// TikTok Darkroom — Ledger (pure logic)
// ──────────────────────────────────────────────
// The ledger is the one place that answers "is this post already handled?".
// Everything the UI shows — what's new, what's saved, what failed — is
// derived from (loaded links) × (ledger). No snapshots, no cursors.

import type { Filters, Ledger, LoadedSource, ParsedLink, PostRecord } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_FILTERS: Filters = {
  includeFavorites: true,
  includeLikes: false,
  range: 'all',
};

/** Posts the user picked, de-duplicated by ID, newest first. */
export function selectLinks(source: LoadedSource | null, filters: Filters, now = Date.now()): ParsedLink[] {
  if (!source) return [];

  const groups: ParsedLink[][] =
    source.kind === 'creator'
      ? [source.links]
      : [
          filters.includeFavorites ? source.favorites : [],
          filters.includeLikes ? source.likes : [],
        ];

  const start = rangeStart(filters.range, now);
  const seen = new Set<string>();
  const out: ParsedLink[] = [];
  for (const group of groups) {
    for (const link of group) {
      if (seen.has(link.id)) continue;
      if (start !== null && (link.timestamp <= 0 || link.timestamp < start)) continue;
      seen.add(link.id);
      out.push(link);
    }
  }
  return out.sort((a, b) => b.timestamp - a.timestamp);
}

function rangeStart(range: Filters['range'], now: number): number | null {
  switch (range) {
    case '30d': return now - 30 * DAY_MS;
    case '90d': return now - 90 * DAY_MS;
    case '365d': return now - 365 * DAY_MS;
    default: return null;
  }
}

/** Done and video posts never need another request. Failed ones do. */
export function isSettled(record: PostRecord | undefined): boolean {
  return record?.status === 'done' || record?.status === 'video';
}

/** The queue: picked posts that aren't settled, minus any to skip this run. */
export function pendingLinks(links: ParsedLink[], ledger: Ledger, skip?: ReadonlySet<string>): ParsedLink[] {
  return links.filter((l) => !isSettled(ledger[l.id]) && !skip?.has(l.id));
}

export interface Summary {
  total: number;
  toDownload: number;
  saved: number;
  videos: number;
  failed: number;
  photos: number;
}

export function summarize(links: ParsedLink[], ledger: Ledger): Summary {
  const s: Summary = { total: links.length, toDownload: 0, saved: 0, videos: 0, failed: 0, photos: 0 };
  for (const link of links) {
    const rec = ledger[link.id];
    if (rec?.status === 'done') {
      s.saved += 1;
      s.photos += rec.files?.length ?? 0;
    } else if (rec?.status === 'video') {
      s.videos += 1;
    } else {
      s.toDownload += 1;
      if (rec?.status === 'failed') s.failed += 1;
    }
  }
  return s;
}

// ── Filenames ────────────────────────────────

/**
 * `2024-03-09_7345…_01.jpg`. The date is taken straight from TikTok's UTC
 * string so it never shifts with the viewer's timezone.
 */
export function filenameFor(link: Pick<ParsedLink, 'id' | 'date'>, index: number, ext: string): string {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(link.date ?? '')?.[0] ?? 'unknown';
  const n = String(index + 1).padStart(2, '0');
  return `${day}_${link.id}_${n}.${ext}`;
}

export function extensionFor(mime: string | null | undefined): string {
  const type = (mime ?? '').toLowerCase().split(';')[0].trim();
  switch (type) {
    case 'image/webp': return 'webp';
    case 'image/png': return 'png';
    case 'image/heic': return 'heic';
    case 'image/heif': return 'heif';
    case 'image/avif': return 'avif';
    case 'image/gif': return 'gif';
    default: return 'jpg';
  }
}

// ── Merging + manifest.json ──────────────────

const RANK: Record<PostRecord['status'], number> = { done: 3, video: 2, failed: 1 };

/** Merge records; a settled status always beats failed, then newest wins. */
export function mergeRecords(base: Ledger, incoming: PostRecord[]): { ledger: Ledger; changed: PostRecord[] } {
  const ledger: Ledger = { ...base };
  const changed: PostRecord[] = [];
  for (const rec of incoming) {
    const cur = ledger[rec.postId];
    const better =
      !cur ||
      RANK[rec.status] > RANK[cur.status] ||
      (RANK[rec.status] === RANK[cur.status] && rec.updatedAt > cur.updatedAt);
    if (better) {
      ledger[rec.postId] = rec;
      changed.push(rec);
    }
  }
  return { ledger, changed };
}

export const MANIFEST_FILENAME = 'manifest.json';

interface ManifestV2 {
  schemaVersion: 2;
  app: 'tiktok-darkroom';
  updatedAt: number;
  posts: PostRecord[];
}

export function serializeManifest(ledger: Ledger, now = Date.now()): string {
  const posts = Object.values(ledger)
    .filter((r) => r.status === 'done' || r.status === 'video')
    .sort((a, b) => a.postId.localeCompare(b.postId));
  const manifest: ManifestV2 = { schemaVersion: 2, app: 'tiktok-darkroom', updatedAt: now, posts };
  return JSON.stringify(manifest, null, 1);
}

/**
 * Read manifest.json from an output folder. Understands the current format
 * and the old v1 format (a flat list of saved images).
 */
export function parseManifest(text: string): PostRecord[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }
  if (!data || typeof data !== 'object') return [];
  const m = data as { schemaVersion?: number; posts?: unknown; entries?: unknown };

  if (m.schemaVersion === 2 && Array.isArray(m.posts)) {
    return m.posts.filter(isPostRecord);
  }

  if (m.schemaVersion === 1 && Array.isArray(m.entries)) {
    const byPost = new Map<string, PostRecord>();
    for (const e of m.entries as Array<Record<string, unknown>>) {
      const postId = typeof e.postId === 'string' ? e.postId : null;
      const filename = typeof e.filename === 'string' ? e.filename : null;
      if (!postId || !filename) continue;
      const rec = byPost.get(postId) ?? {
        postId,
        status: 'done' as const,
        updatedAt: typeof e.downloadedAt === 'number' ? e.downloadedAt : 0,
        date: typeof e.date === 'string' ? e.date : undefined,
        files: [],
      };
      if (!rec.files!.includes(filename)) rec.files!.push(filename);
      byPost.set(postId, rec);
    }
    return [...byPost.values()];
  }

  return [];
}

function isPostRecord(v: unknown): v is PostRecord {
  if (!v || typeof v !== 'object') return false;
  const r = v as PostRecord;
  return typeof r.postId === 'string' && (r.status === 'done' || r.status === 'video' || r.status === 'failed');
}
