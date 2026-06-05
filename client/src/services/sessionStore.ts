// ──────────────────────────────────────────────
// TikTok Darkroom — Session Store (IndexedDB)
// ──────────────────────────────────────────────
// Persists in-flight extraction sessions across tab closes and reloads,
// plus a rolling history of export snapshots used for diff comparisons.

import { openDB, type IDBPDatabase, type DBSchema } from 'idb';
import type { ExportSnapshot, PersistedSession, PersistedSessionV1 } from '../types';
import { DEFAULT_INGEST_CONFIG } from './linkFilters';

const DB_NAME = 'tiktok-darkroom';
const DB_VERSION = 2;
const SESSION_STORE = 'session';
const HANDLE_STORE = 'dirHandles';
const SNAPSHOT_STORE = 'exportSnapshots';
const CURRENT_KEY = 'current';
const MAX_SNAPSHOTS = 5;

interface DarkroomDB extends DBSchema {
  session: {
    key: string;
    value: PersistedSession;
  };
  dirHandles: {
    key: string;
    value: FileSystemDirectoryHandle;
  };
  exportSnapshots: {
    key: string;                   // archive handle or '__anon__'
    value: ExportSnapshot;
  };
}

let dbPromise: Promise<IDBPDatabase<DarkroomDB>> | null = null;

function getDB(): Promise<IDBPDatabase<DarkroomDB>> {
  if (!dbPromise) {
    dbPromise = openDB<DarkroomDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (!db.objectStoreNames.contains(SESSION_STORE)) {
          db.createObjectStore(SESSION_STORE);
        }
        if (!db.objectStoreNames.contains(HANDLE_STORE)) {
          db.createObjectStore(HANDLE_STORE);
        }
        if (oldVersion < 2 && !db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE);
        }
      },
    });
  }
  return dbPromise;
}

/** Load the current persisted session, migrating v1 shapes on the fly. */
export async function loadSession(): Promise<PersistedSession | null> {
  try {
    const db = await getDB();
    const session = await db.get(SESSION_STORE, CURRENT_KEY);
    if (!session) return null;
    return migrateSession(session as PersistedSession | PersistedSessionV1);
  } catch (err) {
    console.warn('[sessionStore] loadSession failed:', err);
    return null;
  }
}

/** Persist a full session snapshot. */
export async function saveSession(session: PersistedSession): Promise<void> {
  try {
    const db = await getDB();
    await db.put(SESSION_STORE, { ...session, lastActivityAt: Date.now() }, CURRENT_KEY);
  } catch (err) {
    console.warn('[sessionStore] saveSession failed:', err);
  }
}

/** Wipe the persisted session (and its directory handle). */
export async function clearSession(): Promise<void> {
  try {
    const db = await getDB();
    await Promise.all([
      db.delete(SESSION_STORE, CURRENT_KEY),
      db.delete(HANDLE_STORE, CURRENT_KEY),
    ]);
  } catch (err) {
    console.warn('[sessionStore] clearSession failed:', err);
  }
}

/** Persist the user's chosen output directory handle (Chromium). */
export async function saveDirHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  try {
    const db = await getDB();
    await db.put(HANDLE_STORE, handle, CURRENT_KEY);
  } catch (err) {
    console.warn('[sessionStore] saveDirHandle failed:', err);
  }
}

/** Load a previously persisted directory handle, if any. */
export async function loadDirHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await getDB();
    const handle = await db.get(HANDLE_STORE, CURRENT_KEY);
    return handle ?? null;
  } catch (err) {
    console.warn('[sessionStore] loadDirHandle failed:', err);
    return null;
  }
}

/**
 * Re-request permission on a previously persisted directory handle.
 * The browser requires this user gesture each session for security.
 * Returns true if read/write permission is granted.
 */
export async function verifyDirHandle(handle: FileSystemDirectoryHandle): Promise<boolean> {
  try {
    const opts: FileSystemHandlePermissionDescriptor = { mode: 'readwrite' };
    const queryResult = await (handle as any).queryPermission(opts);
    if (queryResult === 'granted') return true;
    const requestResult = await (handle as any).requestPermission(opts);
    return requestResult === 'granted';
  } catch (err) {
    console.warn('[sessionStore] verifyDirHandle failed:', err);
    return false;
  }
}

// ── Export snapshots (diff history) ──────────

function snapshotKey(handle: string | null): string {
  return handle && handle.length > 0 ? handle : '__anon__';
}

export async function saveSnapshot(snapshot: ExportSnapshot): Promise<void> {
  try {
    const db = await getDB();
    await db.put(SNAPSHOT_STORE, snapshot, snapshotKey(snapshot.handle));
    await pruneSnapshots(db);
  } catch (err) {
    console.warn('[sessionStore] saveSnapshot failed:', err);
  }
}

export async function loadSnapshot(handle: string | null): Promise<ExportSnapshot | null> {
  try {
    const db = await getDB();
    const snap = await db.get(SNAPSHOT_STORE, snapshotKey(handle));
    return snap ?? null;
  } catch (err) {
    console.warn('[sessionStore] loadSnapshot failed:', err);
    return null;
  }
}

export async function deleteSnapshot(handle: string | null): Promise<void> {
  try {
    const db = await getDB();
    await db.delete(SNAPSHOT_STORE, snapshotKey(handle));
  } catch (err) {
    console.warn('[sessionStore] deleteSnapshot failed:', err);
  }
}

export async function listSnapshots(): Promise<ExportSnapshot[]> {
  try {
    const db = await getDB();
    return await db.getAll(SNAPSHOT_STORE);
  } catch {
    return [];
  }
}

async function pruneSnapshots(db: IDBPDatabase<DarkroomDB>): Promise<void> {
  const all = await db.getAll(SNAPSHOT_STORE);
  if (all.length <= MAX_SNAPSHOTS) return;
  const sorted = all.slice().sort((a, b) => b.importedAt - a.importedAt);
  const toDelete = sorted.slice(MAX_SNAPSHOTS);
  for (const snap of toDelete) {
    await db.delete(SNAPSHOT_STORE, snapshotKey(snap.handle));
  }
}

// ── Migration ────────────────────────────────

function migrateSession(raw: PersistedSession | PersistedSessionV1): PersistedSession {
  if ((raw as PersistedSession).schemaVersion === 2) {
    return raw as PersistedSession;
  }
  const v1 = raw as PersistedSessionV1;
  const upgradedLinks = v1.parsedLinks.map((l) => ({
    id: l.id,
    url: l.url,
    date: l.date,
    timestamp: parseLegacyDate(l.date),
    source: 'favorites' as const,
  }));

  return {
    schemaVersion: 2,
    fileName: v1.fileName,
    sessionStartedAt: v1.sessionStartedAt,
    lastActivityAt: v1.lastActivityAt,
    identity: {
      handle: null,
      displayName: null,
      avatarDataUrl: null,
      bio: null,
      exportImportedAt: v1.sessionStartedAt,
      exportFileName: v1.fileName,
    },
    ingestConfig: DEFAULT_INGEST_CONFIG,
    parsedLinks: upgradedLinks,
    rawLinks: upgradedLinks,
    phase: v1.phase,
    storageMethod: v1.storageMethod,
    outputDir: v1.outputDir,
    cursorIndex: v1.cursorIndex,
    totalLinks: v1.totalLinks,
    savedPhotos: v1.savedPhotos,
    slideshows: v1.slideshows,
    skippedVideos: v1.skippedVideos,
    failed: v1.failed,
    manifest: v1.manifest,
  };
}

function parseLegacyDate(date: string): number {
  if (!date) return 0;
  const d = new Date(date.replace(' ', 'T'));
  const t = d.getTime();
  return Number.isFinite(t) ? t : 0;
}

interface FileSystemHandlePermissionDescriptor {
  mode: 'read' | 'readwrite';
}
