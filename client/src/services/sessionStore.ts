// ──────────────────────────────────────────────
// TikTok Darkroom — Session Store (IndexedDB)
// ──────────────────────────────────────────────
// Persists in-flight extraction sessions across tab closes and reloads.
// Local-first: no server, no cloud, just IDB on the user's machine.

import { openDB, type IDBPDatabase, type DBSchema } from 'idb';
import type { PersistedSession } from '../types';

const DB_NAME = 'tiktok-darkroom';
const DB_VERSION = 1;
const SESSION_STORE = 'session';
const HANDLE_STORE = 'dirHandles';
const CURRENT_KEY = 'current';

interface DarkroomDB extends DBSchema {
  session: {
    key: string;
    value: PersistedSession;
  };
  dirHandles: {
    key: string;
    value: FileSystemDirectoryHandle;
  };
}

let dbPromise: Promise<IDBPDatabase<DarkroomDB>> | null = null;

function getDB(): Promise<IDBPDatabase<DarkroomDB>> {
  if (!dbPromise) {
    dbPromise = openDB<DarkroomDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(SESSION_STORE)) {
          db.createObjectStore(SESSION_STORE);
        }
        if (!db.objectStoreNames.contains(HANDLE_STORE)) {
          db.createObjectStore(HANDLE_STORE);
        }
      },
    });
  }
  return dbPromise;
}

/** Load the current persisted session, if any. */
export async function loadSession(): Promise<PersistedSession | null> {
  try {
    const db = await getDB();
    const session = await db.get(SESSION_STORE, CURRENT_KEY);
    return session ?? null;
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
    // queryPermission and requestPermission are not in standard TS lib yet.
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

interface FileSystemHandlePermissionDescriptor {
  mode: 'read' | 'readwrite';
}
