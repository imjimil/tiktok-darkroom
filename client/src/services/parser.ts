// ──────────────────────────────────────────────
// TikTok Darkroom — JSON Data Export Parser
// ──────────────────────────────────────────────
// Handles both single-file (user_data_tiktok.json) and
// multi-file export formats from TikTok.

import type { ParsedLink } from '../types';

// Matches both tiktok.com and tiktokv.com URL formats
const TIKTOK_ID_REGEX = /(?:tiktok[v]?\.com)\/.*(?:video|photo)\/(\d+)/i;

interface RawFavoriteEntry {
  Date?: string;
  date?: string;
  Link?: string;
  link?: string;
  VideoLink?: string;
}

/**
 * Parse a TikTok data export JSON file and extract bookmarked video links.
 * Handles multiple known export formats.
 */
export function parseExportFile(data: unknown): ParsedLink[] {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid JSON: expected an object');
  }

  const record = data as Record<string, unknown>;
  const links: ParsedLink[] = [];

  // ── Format 1: Single user_data_tiktok.json ──
  // { Activity: { "Favorite Videos": { FavoriteVideoList: [...] } } }
  const activity = record['Activity'] as Record<string, unknown> | undefined;

  if (activity) {
    // Favorites (bookmarked videos)
    const favSection = activity['Favorite Videos'] as Record<string, unknown> | undefined;
    if (favSection) {
      const favList = (favSection['FavoriteVideoList'] || favSection['VideoList']) as RawFavoriteEntry[] | undefined;
      if (Array.isArray(favList)) {
        for (const entry of favList) {
          const link = extractLink(entry, 'favorites');
          if (link) links.push(link);
        }
      }
    }

    // Also check "Like List" / "Liked Videos" for completeness
    const likeSection = activity['Like List'] as Record<string, unknown> | undefined;
    if (likeSection) {
      const likeList = (likeSection['ItemFavoriteList'] || likeSection['VideoList']) as RawFavoriteEntry[] | undefined;
      if (Array.isArray(likeList)) {
        for (const entry of likeList) {
          const link = extractLink(entry, 'likes');
          if (link) links.push(link);
        }
      }
    }

    // Browsing history
    const historySection = activity['Video Browsing History'] as Record<string, unknown> | undefined;
    if (historySection) {
      const historyList = (historySection['VideoList'] || historySection['VideoList']) as RawFavoriteEntry[] | undefined;
      if (Array.isArray(historyList)) {
        for (const entry of historyList) {
          const link = extractLink(entry, 'history');
          if (link) links.push(link);
        }
      }
    }
  }

  // ── Format 2: Separate file (FavoriteVideoList at root) ──
  // { FavoriteVideoList: [...] }
  if (links.length === 0) {
    const directList = record['FavoriteVideoList'] as RawFavoriteEntry[] | undefined;
    if (Array.isArray(directList)) {
      for (const entry of directList) {
        const link = extractLink(entry, 'favorites');
        if (link) links.push(link);
      }
    }
  }

  // ── Format 3: Direct array ──
  if (links.length === 0 && Array.isArray(data)) {
    for (const entry of data as RawFavoriteEntry[]) {
      const link = extractLink(entry, 'favorites');
      if (link) links.push(link);
    }
  }

  // Deduplicate by video ID
  const seen = new Set<string>();
  return links.filter((link) => {
    if (seen.has(link.id)) return false;
    seen.add(link.id);
    return true;
  });
}

function extractLink(entry: RawFavoriteEntry, source: ParsedLink['source']): ParsedLink | null {
  const url = entry.Link || entry.link || entry.VideoLink || '';
  const date = entry.Date || entry.date || '';

  if (!url) return null;

  const match = url.match(TIKTOK_ID_REGEX);
  if (!match) return null;

  return {
    id: match[1],
    url,
    date,
    source,
  };
}

/**
 * Get stats about parsed data
 */
export function getParseStats(links: ParsedLink[]) {
  return {
    total: links.length,
    favorites: links.filter((l) => l.source === 'favorites').length,
    history: links.filter((l) => l.source === 'history').length,
    likes: links.filter((l) => l.source === 'likes').length,
  };
}
