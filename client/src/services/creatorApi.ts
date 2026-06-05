// ──────────────────────────────────────────────
// TikTok Darkroom — Creator Lookup API Client
// ──────────────────────────────────────────────

import type { CreatorFeedPage, CreatorProfile, ParsedLink } from '../types';

const API_BASE = '/api';

export async function fetchCreatorProfile(handle: string, signal?: AbortSignal): Promise<CreatorProfile> {
  const clean = normalizeHandle(handle);
  const response = await fetch(`${API_BASE}/profile/${encodeURIComponent(clean)}/info`, { signal });
  const json = await response.json();
  if (!response.ok || !json?.success) {
    throw new Error(json?.error || `Profile lookup failed (HTTP ${response.status})`);
  }
  return json.data as CreatorProfile;
}

export async function fetchCreatorFeed(
  handle: string,
  options: { cursor?: string | null; until?: number | null; limit?: number } = {},
  signal?: AbortSignal,
): Promise<CreatorFeedPage> {
  const clean = normalizeHandle(handle);
  const params = new URLSearchParams();
  if (options.cursor) params.set('cursor', options.cursor);
  if (options.until) params.set('until', String(options.until));
  if (options.limit) params.set('limit', String(options.limit));
  const url = `${API_BASE}/profile/${encodeURIComponent(clean)}/posts${params.size > 0 ? `?${params}` : ''}`;
  const response = await fetch(url, { signal });
  const json = await response.json();
  if (!response.ok || !json?.success) {
    throw new Error(json?.error || `Feed lookup failed (HTTP ${response.status})`);
  }
  return json.data as CreatorFeedPage;
}

export interface CollectProgress {
  page: number;
  scanned: number;            // total posts seen across all pages
  candidates: number;         // likely slideshows so far
}

export interface CollectResult {
  links: ParsedLink[];        // all posts in the time window
  scanned: number;            // total posts walked
  candidates: number;         // posts the feed thinks are slideshows
}

/**
 * Walk the creator feed and collect every post inside the time window.
 *
 * We deliberately do NOT pre-filter slideshows here — TikWM's feed listing
 * is unreliable about `images`, and the per-URL identify step already
 * separates slideshows from videos. Returning everything keeps us
 * resilient to upstream shape drift.
 */
export async function collectCreatorPosts(
  handle: string,
  options: {
    untilTs?: number | null;
    maxPosts?: number;
    onProgress?: (progress: CollectProgress) => void;
  } = {},
  signal?: AbortSignal,
): Promise<CollectResult> {
  const clean = normalizeHandle(handle);
  const max = options.maxPosts ?? 800;
  const links: ParsedLink[] = [];
  let cursor: string | null = null;
  let scanned = 0;
  let candidates = 0;

  for (let pageIdx = 0; pageIdx < 40; pageIdx++) {
    if (signal?.aborted) break;

    const page = await fetchCreatorFeed(clean, { cursor }, signal);

    let pageReachedOlder = false;

    for (const item of page.items) {
      scanned += 1;
      if (item.likelySlideshow) candidates += 1;

      const tsMs = item.createTime * 1000;
      if (options.untilTs && tsMs > 0 && tsMs < options.untilTs) {
        pageReachedOlder = true;
        continue;
      }

      links.push({
        id: item.postId,
        url: item.url,
        date: tsMs > 0
          ? new Date(tsMs).toISOString().replace('T', ' ').slice(0, 19)
          : '',
        timestamp: tsMs,
        source: 'creator',
        authorHandle: clean,
      });

      if (links.length >= max) break;
    }

    options.onProgress?.({ page: pageIdx + 1, scanned, candidates });

    if (links.length >= max) break;
    if (pageReachedOlder) break;
    if (!page.hasMore || !page.cursor) break;
    cursor = page.cursor;
  }

  return { links, scanned, candidates };
}

export function normalizeHandle(handle: string): string {
  return handle.trim().replace(/^@+/, '').toLowerCase();
}

export function isValidHandle(handle: string): boolean {
  const clean = normalizeHandle(handle);
  return /^[a-z0-9._]{2,24}$/.test(clean);
}
