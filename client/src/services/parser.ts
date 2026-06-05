// ──────────────────────────────────────────────
// TikTok Darkroom — JSON Data Export Parser
// ──────────────────────────────────────────────
// Handles both single-file (user_data_tiktok.json) and
// multi-file export formats from TikTok.
//
// Reads three sections:
//   • Profile.Profile Information.ProfileMap → identity card
//   • Activity.Favorite Videos.FavoriteVideoList → saved/bookmarked
//   • Activity.Like List.ItemFavoriteList → likes (optional, off by default)

import type { ArchiveIdentity, LinkSource, ParsedLink } from '../types';

const TIKTOK_ID_REGEX = /(?:tiktok[v]?\.com)\/.*(?:video|photo)\/(\d+)/i;

interface RawEntry {
  Date?: string;
  date?: string;
  Link?: string;
  link?: string;
  VideoLink?: string;
}

export interface ParsedExport {
  identity: ArchiveIdentity;
  favorites: ParsedLink[];
  likes: ParsedLink[];
}

/**
 * Parse a TikTok data export JSON file and return identity + per-source links.
 * Handles known export shapes; missing sections return empty arrays.
 */
export function parseExportFile(data: unknown, fileName: string): ParsedExport {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid JSON: expected an object');
  }

  const record = data as Record<string, unknown>;
  const importedAt = Date.now();

  const identity = parseProfile(record, fileName, importedAt);
  const favorites = parseFavorites(record);
  const likes = parseLikes(record);

  return {
    identity,
    favorites: dedupeBySource(favorites, 'favorites'),
    likes: dedupeBySource(likes, 'likes'),
  };
}

/** Returns true if at least one source had any usable entries. */
export function hasAnyLinks(parsed: ParsedExport): boolean {
  return parsed.favorites.length > 0 || parsed.likes.length > 0;
}

// ── Profile ──────────────────────────────────

function parseProfile(
  record: Record<string, unknown>,
  fileName: string,
  importedAt: number,
): ArchiveIdentity {
  const profile = record['Profile'] as Record<string, unknown> | undefined;
  const profileInfo = profile?.['Profile Information'] as Record<string, unknown> | undefined;
  const map = profileInfo?.['ProfileMap'] as Record<string, unknown> | undefined;

  const handle = typeof map?.['userName'] === 'string' && map['userName']
    ? String(map['userName'])
    : null;
  const bio = typeof map?.['bioDescription'] === 'string' && map['bioDescription']
    ? String(map['bioDescription'])
    : null;
  const photo = typeof map?.['profilePhoto'] === 'string' && map['profilePhoto']
    ? String(map['profilePhoto'])
    : null;

  return {
    handle,
    displayName: null,
    avatarDataUrl: normalizeAvatar(photo),
    bio,
    exportImportedAt: importedAt,
    exportFileName: fileName,
  };
}

function normalizeAvatar(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith('data:') || raw.startsWith('http')) return raw;
  return null;
}

// ── Favorites ────────────────────────────────

function parseFavorites(record: Record<string, unknown>): ParsedLink[] {
  const activity = record['Activity'] as Record<string, unknown> | undefined;
  const favSection = activity?.['Favorite Videos'] as Record<string, unknown> | undefined;
  const favList = (favSection?.['FavoriteVideoList'] || favSection?.['VideoList']) as RawEntry[] | undefined;

  if (Array.isArray(favList)) {
    return collectEntries(favList, 'favorites');
  }

  const directList = record['FavoriteVideoList'] as RawEntry[] | undefined;
  if (Array.isArray(directList)) {
    return collectEntries(directList, 'favorites');
  }

  if (Array.isArray(record)) {
    return collectEntries(record as RawEntry[], 'favorites');
  }

  return [];
}

// ── Likes ────────────────────────────────────

function parseLikes(record: Record<string, unknown>): ParsedLink[] {
  const activity = record['Activity'] as Record<string, unknown> | undefined;
  const likeSection = activity?.['Like List'] as Record<string, unknown> | undefined;
  const likeList = likeSection?.['ItemFavoriteList'] as RawEntry[] | undefined;

  if (Array.isArray(likeList)) {
    return collectEntries(likeList, 'likes');
  }

  return [];
}

// ── Shared helpers ───────────────────────────

function collectEntries(entries: RawEntry[], source: LinkSource): ParsedLink[] {
  const out: ParsedLink[] = [];
  for (const entry of entries) {
    const link = extractLink(entry, source);
    if (link) out.push(link);
  }
  return out;
}

function extractLink(entry: RawEntry, source: LinkSource): ParsedLink | null {
  const url = entry.Link || entry.link || entry.VideoLink || '';
  const date = entry.Date || entry.date || '';

  if (!url) return null;

  const match = url.match(TIKTOK_ID_REGEX);
  if (!match) return null;

  return {
    id: match[1],
    url,
    date,
    timestamp: toTimestamp(date),
    source,
  };
}

function dedupeBySource(links: ParsedLink[], _source: LinkSource): ParsedLink[] {
  const seen = new Set<string>();
  const out: ParsedLink[] = [];
  for (const link of links) {
    if (seen.has(link.id)) continue;
    seen.add(link.id);
    out.push(link);
  }
  return out;
}

/** Parse TikTok's "YYYY-MM-DD HH:mm:ss" into Unix ms. Returns 0 if invalid. */
export function toTimestamp(date: string): number {
  if (!date) return 0;
  const d = new Date(date.replace(' ', 'T'));
  const t = d.getTime();
  return Number.isFinite(t) ? t : 0;
}

/** Quick stats for the ingest UI. */
export function getParseStats(parsed: ParsedExport) {
  return {
    favorites: parsed.favorites.length,
    likes: parsed.likes.length,
    total: parsed.favorites.length + parsed.likes.length,
  };
}
