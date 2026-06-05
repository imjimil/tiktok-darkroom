// ──────────────────────────────────────────────
// TikTok Darkroom — On-Disk Manifest
// ──────────────────────────────────────────────
// Persists a `manifest.json` file inside the user's chosen output folder.
// It mirrors the in-memory download list and unlocks two things:
//   1. Skip already-saved post IDs on resumed/incremental runs
//   2. Bootstrap the Opal handoff bundle described in the project plan

import type { ArchiveIdentity, PersistedDownload } from '../types';

export const MANIFEST_FILENAME = 'manifest.json';
const MANIFEST_SCHEMA = 1;

export interface DiskManifest {
  schemaVersion: 1;
  archiveHandle: string | null;
  generatedAt: number;
  entries: PersistedDownload[];
}

/** Read `manifest.json` from an output directory. Missing or invalid → null. */
export async function readManifest(
  dirHandle: FileSystemDirectoryHandle,
): Promise<DiskManifest | null> {
  try {
    const fileHandle = await dirHandle.getFileHandle(MANIFEST_FILENAME);
    const file = await fileHandle.getFile();
    const text = await file.text();
    const parsed = JSON.parse(text) as DiskManifest;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== MANIFEST_SCHEMA) {
      return null;
    }
    if (!Array.isArray(parsed.entries)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Write the manifest atomically-ish: serialize, overwrite the existing file.
 * Failures are logged but never thrown — losing the manifest must never
 * abort an active extraction.
 *
 * Existing entries from other archives are merged in (folder-shared use case),
 * so the manifest is the union of every archive that has written there.
 */
export async function writeManifest(
  dirHandle: FileSystemDirectoryHandle,
  identity: ArchiveIdentity,
  entries: PersistedDownload[],
): Promise<void> {
  try {
    const existing = await readManifest(dirHandle);
    const stampedEntries = entries.map((entry) => ({
      ...entry,
      archiveHandle: entry.archiveHandle ?? identity.handle ?? null,
    }));

    const merged = existing
      ? mergeEntries(existing.entries, stampedEntries)
      : stampedEntries;

    const manifest: DiskManifest = {
      schemaVersion: MANIFEST_SCHEMA,
      archiveHandle: identity.handle ?? null,
      generatedAt: Date.now(),
      entries: merged,
    };
    const fileHandle = await dirHandle.getFileHandle(MANIFEST_FILENAME, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(manifest, null, 2));
    await writable.close();
  } catch (err) {
    console.warn('[manifest] write failed:', err);
  }
}

/** Filter manifest entries down to the ones owned by the given archive handle.
 *  Untagged (legacy) entries fall through as "ambient" so older folders still
 *  benefit from skip-state on first re-import. */
export function entriesForArchive(
  entries: PersistedDownload[],
  handle: string | null,
): PersistedDownload[] {
  if (!handle) return entries;
  return entries.filter((e) => !e.archiveHandle || e.archiveHandle === handle);
}

/** Build a fast lookup set of post IDs already on disk. */
export function downloadedPostIds(entries: PersistedDownload[]): Set<string> {
  const out = new Set<string>();
  for (const entry of entries) out.add(entry.postId);
  return out;
}

function mergeEntries(
  existing: PersistedDownload[],
  next: PersistedDownload[],
): PersistedDownload[] {
  const byKey = new Map<string, PersistedDownload>();
  for (const entry of existing) byKey.set(keyFor(entry), entry);
  for (const entry of next) byKey.set(keyFor(entry), entry);
  return Array.from(byKey.values());
}

function keyFor(entry: PersistedDownload): string {
  return `${entry.archiveHandle ?? ''}::${entry.postId}::${entry.index}`;
}
