// ──────────────────────────────────────────────
// TikTok Darkroom — File System Service
// ──────────────────────────────────────────────
// Handles writing images to disk via File System Access API
// with JSZip fallback for unsupported browsers.

import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type { ArchiveIdentity, PersistedDownload } from '../types';
import { readManifest, writeManifest } from './manifest';

const MAX_ZIP_SIZE = 500 * 1024 * 1024; // 500MB per zip chunk

export interface SelectDirectoryResult {
  name: string;
  handle: FileSystemDirectoryHandle | null;
}

export class FileSystemService {
  private dirHandle: FileSystemDirectoryHandle | null = null;
  private zip: JSZip | null = null;
  private zipSize = 0;
  private zipChunkIndex = 0;
  private useNative: boolean;

  constructor() {
    this.useNative = FileSystemService.isNativeSupported();
  }

  /** Force JSZip fallback */
  forceZipFallback() {
    this.useNative = false;
    this.zip = new JSZip();
    this.zipSize = 0;
    this.zipChunkIndex = 0;
  }

  /** Resume into an existing zip chunk index (so resumed sessions write `_part2`, `_part3`, etc.). */
  setZipChunkIndex(index: number) {
    this.zipChunkIndex = index;
  }

  /** Check if File System Access API is available */
  static isNativeSupported(): boolean {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  }

  /** Prompt user to select output directory (native). Throws error if cancelled. */
  async selectDirectory(): Promise<SelectDirectoryResult> {
    if (!this.useNative) return { name: 'Downloads (ZIP)', handle: null };

    try {
      this.dirHandle = await window.showDirectoryPicker({
        mode: 'readwrite',
        startIn: 'downloads',
      });
      return { name: this.dirHandle.name, handle: this.dirHandle };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error('USER_CANCELLED');
      }
      throw err;
    }
  }

  /**
   * Adopt an externally-supplied directory handle (typically restored from
   * IndexedDB on resume). Caller is responsible for re-verifying permission
   * before passing it in.
   */
  setDirHandle(handle: FileSystemDirectoryHandle) {
    this.useNative = true;
    this.dirHandle = handle;
  }

  /** Drop all in-memory state. Used when the user resets the session. */
  detach() {
    this.dirHandle = null;
    this.zip = null;
    this.zipSize = 0;
    this.zipChunkIndex = 0;
    this.useNative = FileSystemService.isNativeSupported();
  }

  /** Write an image blob to disk */
  async writeImage(filename: string, blob: Blob): Promise<void> {
    if (this.useNative && this.dirHandle) {
      await this.writeNative(filename, blob);
    } else {
      await this.writeToZip(filename, blob);
    }
  }

  /**
   * Read a previously-saved image back from disk (native path only).
   * Returns null if the handle is gone or the file isn't present (e.g.
   * ZIP method, where files have already been bundled and downloaded).
   */
  async readImage(filename: string): Promise<Blob | null> {
    if (!this.useNative || !this.dirHandle) return null;
    try {
      const fileHandle = await this.dirHandle.getFileHandle(filename);
      return await fileHandle.getFile();
    } catch {
      return null;
    }
  }

  /** Generate the output filename from metadata */
  static generateFilename(date: string, postId: string, index: number): string {
    let dateStr = 'unknown';
    if (date) {
      try {
        const d = new Date(date.replace(' ', 'T'));
        if (!isNaN(d.getTime())) {
          dateStr = d.toISOString().split('T')[0];
        }
      } catch {
        dateStr = date.split(' ')[0] || 'unknown';
      }
    }

    const idx = String(index + 1).padStart(2, '0');
    return `${dateStr}_${postId}_${idx}.jpg`;
  }

  /** Flush any remaining ZIP data and trigger download */
  async finalize(): Promise<void> {
    if (!this.useNative && this.zip) {
      const keys = Object.keys(this.zip.files);
      if (keys.length > 0) {
        await this.flushZip();
      }
      this.zip = null;
    }
  }

  get isNative(): boolean {
    return this.useNative;
  }

  get hasDirHandle(): boolean {
    return this.dirHandle !== null;
  }

  /** Read the on-disk manifest (native mode only). */
  async readDiskManifest() {
    if (!this.useNative || !this.dirHandle) return null;
    return readManifest(this.dirHandle);
  }

  /**
   * Persist the manifest to disk (native mode only). Silent no-op for ZIP
   * mode — the ZIP archive itself is the manifest in that workflow.
   */
  async writeDiskManifest(identity: ArchiveIdentity, entries: PersistedDownload[]): Promise<void> {
    if (!this.useNative || !this.dirHandle) return;
    await writeManifest(this.dirHandle, identity, entries);
  }

  // ── Private ────────────────────────────────

  private async writeNative(filename: string, blob: Blob): Promise<void> {
    if (!this.dirHandle) throw new Error('No directory selected');

    const fileHandle = await this.dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
  }

  private async writeToZip(filename: string, blob: Blob): Promise<void> {
    if (!this.zip) {
      this.zip = new JSZip();
      this.zipSize = 0;
    }

    this.zip.file(filename, blob);
    this.zipSize += blob.size;

    if (this.zipSize >= MAX_ZIP_SIZE) {
      await this.flushZip();
      this.zip = new JSZip();
      this.zipSize = 0;
    }
  }

  private async flushZip(): Promise<void> {
    if (!this.zip) return;

    this.zipChunkIndex++;
    const zipBlob = await this.zip.generateAsync({
      type: 'blob',
      compression: 'STORE',
    });

    const suffix = this.zipChunkIndex > 1 ? `_part${this.zipChunkIndex}` : '';
    saveAs(zipBlob, `tiktok-darkroom${suffix}.zip`);
  }
}

// Singleton
export const fileSystemService = new FileSystemService();
