// ──────────────────────────────────────────────
// TikTok Darkroom — JSON Data Export Parser
// ──────────────────────────────────────────────
// TikTok renames parent folders between export generations; the leaf list
// keys stay put. We try known 2024 / 2026 paths first, then BFS for those
// leaf names. We never walk comment/DM/watch-history arrays.
//
// Known layouts (anonymized):
//   2024  Activity.Favorite Videos.FavoriteVideoList
//         Activity.Like List.ItemFavoriteList
//         Profile.Profile Information.ProfileMap
//   2026  Likes and Favorites.Favorite Videos.FavoriteVideoList
//         Likes and Favorites.Like List.ItemFavoriteList
//         Profile And Settings.Profile Info.ProfileMap

import type { ArchiveIdentity, LinkSource, ParsedLink } from '../types';

const TIKTOK_ID_REGEX = /(?:tiktok[v]?\.com)\/.*(?:video|photo)\/(\d+)/i;
const HUNT_DEPTH = 5;

const FAVORITE_LIST_KEYS = ['FavoriteVideoList', 'VideoList'] as const;
const LIKE_LIST_KEYS = ['ItemFavoriteList'] as const;
const PROFILE_MAP_KEYS = ['ProfileMap'] as const;

const FAVORITE_PATHS: string[][] = [
  ['Activity', 'Favorite Videos', 'FavoriteVideoList'],
  ['Activity', 'Favorite Videos', 'VideoList'],
  ['Likes and Favorites', 'Favorite Videos', 'FavoriteVideoList'],
  ['Likes and Favorites', 'Favorite Videos', 'VideoList'],
  ['FavoriteVideoList'],
];

const LIKE_PATHS: string[][] = [
  ['Activity', 'Like List', 'ItemFavoriteList'],
  ['Likes and Favorites', 'Like List', 'ItemFavoriteList'],
];

const PROFILE_PATHS: string[][] = [
  ['Profile', 'Profile Information', 'ProfileMap'],
  ['Profile And Settings', 'Profile Info', 'ProfileMap'],
];

export const MISSING_LIST_KEYS_MESSAGE =
  "Couldn't find FavoriteVideoList or ItemFavoriteList in this export. TikTok may have renamed those lists — request JSON format and try again.";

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
  foundFavoriteList: boolean;
  foundLikeList: boolean;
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

  let favoriteList: RawEntry[] | null = null;
  let likeList: RawEntry[] | null = null;

  if (Array.isArray(record)) {
    favoriteList = record as RawEntry[];
  } else {
    favoriteList = findArray(record, FAVORITE_PATHS, FAVORITE_LIST_KEYS);
    likeList = findArray(record, LIKE_PATHS, LIKE_LIST_KEYS);
  }

  const favorites = favoriteList ? collectEntries(favoriteList, 'favorites') : [];
  const likes = likeList ? collectEntries(likeList, 'likes') : [];

  return {
    identity,
    favorites: dedupeBySource(favorites),
    likes: dedupeBySource(likes),
    foundFavoriteList: favoriteList !== null,
    foundLikeList: likeList !== null,
  };
}

/** Returns true if at least one source had any usable entries. */
export function hasAnyLinks(parsed: ParsedExport): boolean {
  return parsed.favorites.length > 0 || parsed.likes.length > 0;
}

export function lastActivityOf(links: ParsedLink[]): number {
  let max = 0;
  for (const link of links) {
    if (link.timestamp > max) max = link.timestamp;
  }
  return max;
}

// ── Profile ──────────────────────────────────

function parseProfile(
  record: Record<string, unknown>,
  fileName: string,
  importedAt: number,
): ArchiveIdentity {
  const map = findObject(record, PROFILE_PATHS, PROFILE_MAP_KEYS);

  const handle = asNonEmptyString(map?.['userName']);
  const displayName = asNonEmptyString(map?.['displayName']);
  const bio = asNonEmptyString(map?.['bioDescription']);
  const photo = asNonEmptyString(map?.['profilePhoto']);

  return {
    handle,
    displayName,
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

function asNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

// ── Path lookup + key hunt ───────────────────

function findArray(
  root: Record<string, unknown>,
  knownPaths: string[][],
  leafKeys: readonly string[],
): RawEntry[] | null {
  for (const path of knownPaths) {
    const value = getAtPath(root, path);
    if (Array.isArray(value)) return value as RawEntry[];
  }
  const hunted = huntByKeys(root, leafKeys, 'array');
  return Array.isArray(hunted) ? (hunted as RawEntry[]) : null;
}

function findObject(
  root: Record<string, unknown>,
  knownPaths: string[][],
  leafKeys: readonly string[],
): Record<string, unknown> | null {
  for (const path of knownPaths) {
    const value = getAtPath(root, path);
    if (isPlainObject(value)) return value;
  }
  const hunted = huntByKeys(root, leafKeys, 'object');
  return isPlainObject(hunted) ? hunted : null;
}

function getAtPath(root: Record<string, unknown>, path: string[]): unknown {
  let cursor: unknown = root;
  for (const key of path) {
    if (!isPlainObject(cursor)) return undefined;
    cursor = cursor[key];
  }
  return cursor;
}

/**
 * BFS over objects only. Arrays are read only when the key itself is a
 * target leaf — we never iterate comment/DM/watch-history payloads.
 */
function huntByKeys(
  root: Record<string, unknown>,
  leafKeys: readonly string[],
  want: 'array' | 'object',
): unknown {
  const wanted = new Set(leafKeys);
  const queue: Array<{ node: Record<string, unknown>; depth: number }> = [
    { node: root, depth: 0 },
  ];

  while (queue.length > 0) {
    const { node, depth } = queue.shift()!;
    for (const [key, value] of Object.entries(node)) {
      if (wanted.has(key)) {
        if (want === 'array' && Array.isArray(value)) return value;
        if (want === 'object' && isPlainObject(value)) return value;
      }
      if (depth < HUNT_DEPTH && isPlainObject(value)) {
        queue.push({ node: value, depth: depth + 1 });
      }
    }
  }

  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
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

function dedupeBySource(links: ParsedLink[]): ParsedLink[] {
  const seen = new Set<string>();
  const out: ParsedLink[] = [];
  for (const link of links) {
    if (seen.has(link.id)) continue;
    seen.add(link.id);
    out.push(link);
  }
  return out;
}

/** Parse TikTok's "YYYY-MM-DD HH:mm:ss" (optional trailing UTC) into Unix ms. */
export function toTimestamp(date: string): number {
  if (!date) return 0;
  const trimmed = date.replace(/\s+UTC$/i, '').trim();
  const d = new Date(trimmed.replace(' ', 'T'));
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
