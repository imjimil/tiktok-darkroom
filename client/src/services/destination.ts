// ──────────────────────────────────────────────
// TikTok Darkroom — Where photos go
// ──────────────────────────────────────────────
//   Folder  (Chromium desktop)  files written straight to disk, plus manifest.json
//   ZIP     (everything else)   staged in memory, saved as numbered parts.
//                               A post only counts as done once its part is saved.

import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type { Ledger, PostRecord } from '../types';
import { MANIFEST_FILENAME, parseManifest, serializeManifest } from './ledger';

export function folderSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
};

export async function pickFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await (window as unknown as {
      showDirectoryPicker: (o: object) => Promise<FileSystemDirectoryHandle>;
    }).showDirectoryPicker({ mode: 'readwrite', startIn: 'pictures', id: 'darkroom-output' });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return null;
    throw err;
  }
}

/** Must be called from a click: the browser asks again after every reload. */
export async function ensurePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  const h = handle as PermissionHandle;
  try {
    if ((await h.queryPermission?.({ mode: 'readwrite' })) === 'granted') return true;
    return (await h.requestPermission?.({ mode: 'readwrite' })) === 'granted';
  } catch {
    return false;
  }
}

export async function hasPermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  try {
    return (await (handle as PermissionHandle).queryPermission?.({ mode: 'readwrite' })) === 'granted';
  } catch {
    return false;
  }
}

export class FolderWriter {
  private manifestChain: Promise<void> = Promise.resolve();

  constructor(readonly handle: FileSystemDirectoryHandle) {}

  get name(): string {
    return this.handle.name;
  }

  async write(filename: string, blob: Blob): Promise<void> {
    const file = await this.handle.getFileHandle(filename, { create: true });
    const writable = await file.createWritable();
    try {
      await writable.write(blob);
    } finally {
      await writable.close();
    }
  }

  async read(filename: string): Promise<File | null> {
    try {
      return await (await this.handle.getFileHandle(filename)).getFile();
    } catch {
      return null;
    }
  }

  async readManifest(): Promise<PostRecord[]> {
    const file = await this.read(MANIFEST_FILENAME);
    return file ? parseManifest(await file.text()) : [];
  }

  /** Serialized so overlapping saves can't interleave. Never throws. */
  writeManifest(ledger: Ledger): Promise<void> {
    const text = serializeManifest(ledger);
    this.manifestChain = this.manifestChain
      .then(() => this.write(MANIFEST_FILENAME, new Blob([text], { type: 'application/json' })))
      .catch((err) => console.warn('[folder] manifest write failed', err));
    return this.manifestChain;
  }
}

/** ~80MB keeps phones comfortably inside their memory budget. */
const ZIP_PART_BYTES = 80 * 1024 * 1024;

export class ZipBatch {
  private zip = new JSZip();
  private bytes = 0;
  private staged: PostRecord[] = [];

  get stagedCount(): number {
    return this.staged.length;
  }

  get isFull(): boolean {
    return this.bytes >= ZIP_PART_BYTES;
  }

  addFile(filename: string, blob: Blob): void {
    this.zip.file(filename, blob);
    this.bytes += blob.size;
  }

  /** Mark a post as complete inside this part (not yet saved to the device). */
  stagePost(record: PostRecord): void {
    this.staged.push(record);
  }

  /** Save the part; returns the posts that are now safely on the device. */
  async save(part: number): Promise<PostRecord[]> {
    if (this.staged.length === 0) return [];
    const blob = await this.zip.generateAsync({ type: 'blob', compression: 'STORE' });
    const day = new Date().toISOString().slice(0, 10);
    saveAs(blob, `darkroom-${day}-part${part}.zip`);
    const saved = this.staged;
    this.zip = new JSZip();
    this.bytes = 0;
    this.staged = [];
    return saved;
  }
}
