// ──────────────────────────────────────────────
// TikTok Darkroom — File System Service
// ──────────────────────────────────────────────
// Handles writing images to disk via File System Access API
// with JSZip fallback for unsupported browsers.

import JSZip from 'jszip';
import { saveAs } from 'file-saver';

const MAX_ZIP_SIZE = 500 * 1024 * 1024; // 500MB per zip chunk

export class FileSystemService {
  private dirHandle: FileSystemDirectoryHandle | null = null;
  private zip: JSZip | null = null;
  private zipSize = 0;
  private zipChunkIndex = 0;
  private useNative: boolean;

  constructor() {
    this.useNative = FileSystemService.isNativeSupported();
  }

  /** Check if File System Access API is available */
  static isNativeSupported(): boolean {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  }

  /** Prompt user to select output directory (native) or init JSZip */
  async selectDirectory(): Promise<string> {
    if (this.useNative) {
      try {
        this.dirHandle = await window.showDirectoryPicker({
          mode: 'readwrite',
          startIn: 'downloads',
        });
        return this.dirHandle.name;
      } catch (err) {
        // User cancelled or API unavailable — fall back to JSZip
        console.warn('[fs] Native picker failed, falling back to JSZip:', err);
        this.useNative = false;
      }
    }

    // JSZip fallback
    this.zip = new JSZip();
    this.zipSize = 0;
    this.zipChunkIndex = 0;
    return 'Downloads (ZIP)';
  }

  /** Write an image blob to disk */
  async writeImage(filename: string, blob: Blob): Promise<void> {
    if (this.useNative && this.dirHandle) {
      await this.writeNative(filename, blob);
    } else {
      await this.writeToZip(filename, blob);
    }
  }

  /** Generate the output filename from metadata */
  static generateFilename(date: string, postId: string, index: number): string {
    // Input date: "2023-08-09 16:46:04"
    let dateStr = 'unknown';
    if (date) {
      try {
        const d = new Date(date.replace(' ', 'T'));
        if (!isNaN(d.getTime())) {
          dateStr = d.toISOString().split('T')[0]; // YYYY-MM-DD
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

    // Flush if we've exceeded the chunk limit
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
      compression: 'STORE', // Images are already compressed
    });

    const suffix = this.zipChunkIndex > 1 ? `_part${this.zipChunkIndex}` : '';
    saveAs(zipBlob, `tiktok-darkroom${suffix}.zip`);
  }
}

// Singleton
export const fileSystemService = new FileSystemService();
