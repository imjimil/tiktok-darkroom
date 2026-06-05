// ──────────────────────────────────────────────
// TikTok Darkroom — Link Filtering
// ──────────────────────────────────────────────
// Pure functions for narrowing parsed links by category and time
// before they hit the extraction queue.

import type { IngestConfig, ParsedLink, TimeRange } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Merge favorites + likes per the user's category toggles, then drop anything
 * outside the chosen time window. Favorites take precedence when an ID
 * appears in both sources.
 */
export function applyIngestConfig(
  favorites: ParsedLink[],
  likes: ParsedLink[],
  config: IngestConfig,
): ParsedLink[] {
  const merged: ParsedLink[] = [];
  const seen = new Set<string>();

  if (config.includeFavorites) {
    for (const link of favorites) {
      if (seen.has(link.id)) continue;
      seen.add(link.id);
      merged.push(link);
    }
  }

  if (config.includeLikes) {
    for (const link of likes) {
      if (seen.has(link.id)) continue;
      seen.add(link.id);
      merged.push(link);
    }
  }

  const window = resolveWindow(config.timeRange);
  const filtered = window ? merged.filter((l) => withinWindow(l.timestamp, window)) : merged;

  return filtered.sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Resolved absolute window in Unix ms, or null when the user picked "all".
 * Returned as [start, end] inclusive.
 */
export function resolveWindow(range: TimeRange): [number, number] | null {
  if (range.preset === 'all') return null;

  if (range.preset === 'custom') {
    const start = range.customStart ?? 0;
    const end = range.customEnd ?? Date.now();
    if (start <= 0 && end <= 0) return null;
    return [start, end];
  }

  const days = range.preset === '30d' ? 30 : range.preset === '90d' ? 90 : 365;
  const end = Date.now();
  const start = end - days * DAY_MS;
  return [start, end];
}

function withinWindow(ts: number, [start, end]: [number, number]): boolean {
  if (ts <= 0) return false;
  return ts >= start && ts <= end;
}

/**
 * Count how many links fall inside the active window per source — useful for
 * the live preview in the Film Gate panel.
 */
export function countByCategory(
  favorites: ParsedLink[],
  likes: ParsedLink[],
  range: TimeRange,
): { favorites: number; likes: number } {
  const window = resolveWindow(range);
  if (!window) {
    return { favorites: favorites.length, likes: likes.length };
  }
  return {
    favorites: favorites.filter((l) => withinWindow(l.timestamp, window)).length,
    likes: likes.filter((l) => withinWindow(l.timestamp, window)).length,
  };
}

/**
 * Earliest and latest timestamps in a link list — used to render the
 * histogram axis and date-range hints.
 */
export function dateBounds(links: ParsedLink[]): { earliest: number; latest: number } | null {
  let earliest = Infinity;
  let latest = -Infinity;
  for (const link of links) {
    if (link.timestamp <= 0) continue;
    if (link.timestamp < earliest) earliest = link.timestamp;
    if (link.timestamp > latest) latest = link.timestamp;
  }
  if (earliest === Infinity) return null;
  return { earliest, latest };
}

export const DEFAULT_INGEST_CONFIG: IngestConfig = {
  includeFavorites: true,
  includeLikes: false,
  timeRange: { preset: 'all' },
};
