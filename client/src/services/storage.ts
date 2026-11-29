// ──────────────────────────────────────────────
// TikTok Darkroom — Device storage (IndexedDB)
// ──────────────────────────────────────────────
//   posts  one PostRecord per post ID — written after every post, so a
//          refresh loses at most the post in flight
//   kv     the loaded source, filters, active job, and folder handle

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Filters, JobState, Ledger, LoadedSource, PostRecord } from '../types';

const DB_NAME = 'tiktok-darkroom';
const DB_VERSION = 3;

interface KvValues {
  source: LoadedSource;
  filters: Filters;
  job: JobState;
  dirHandle: FileSystemDirectoryHandle;
}
type KvKey = keyof KvValues;

interface DarkroomDB extends DBSchema {
  posts: { key: string; value: PostRecord };
  kv: { key: string; value: KvValues[KvKey] };
}

let dbPromise: Promise<IDBPDatabase<DarkroomDB>> | null = null;

function db(): Promise<IDBPDatabase<DarkroomDB>> {
  if (!dbPromise) {
    dbPromise = openDB<DarkroomDB>(DB_NAME, DB_VERSION, {
      upgrade(database) {
        // Earlier versions kept a cursor-based session, export snapshots and
        // a separate handle store. None of it is compatible; drop it.
        const names = database.objectStoreNames as unknown as DOMStringList;
        for (const legacy of ['session', 'exportSnapshots', 'dirHandles']) {
          if (names.contains(legacy)) database.deleteObjectStore(legacy as never);
        }
        if (!names.contains('posts')) database.createObjectStore('posts', { keyPath: 'postId' });
        if (!names.contains('kv')) database.createObjectStore('kv');
      },
    });
  }
  return dbPromise;
}

export async function loadLedger(): Promise<Ledger> {
  try {
    const all = await (await db()).getAll('posts');
    const ledger: Ledger = {};
    for (const rec of all) ledger[rec.postId] = rec;
    return ledger;
  } catch (err) {
    console.warn('[storage] loadLedger failed', err);
    return {};
  }
}

export async function putRecords(records: PostRecord[]): Promise<void> {
  if (records.length === 0) return;
  const tx = (await db()).transaction('posts', 'readwrite');
  await Promise.all([...records.map((r) => tx.store.put(r)), tx.done]);
}

export async function clearLedger(): Promise<void> {
  await (await db()).clear('posts');
}

export async function getKv<K extends KvKey>(key: K): Promise<KvValues[K] | null> {
  try {
    return ((await (await db()).get('kv', key)) as KvValues[K] | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function setKv<K extends KvKey>(key: K, value: KvValues[K]): Promise<void> {
  try {
    await (await db()).put('kv', value, key);
  } catch (err) {
    console.warn(`[storage] setKv(${key}) failed`, err);
  }
}

export async function deleteKv(key: KvKey): Promise<void> {
  try {
    await (await db()).delete('kv', key);
  } catch {
    /* ignore */
  }
}
