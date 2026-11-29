// ──────────────────────────────────────────────
// TikTok Darkroom — Downloader
// ──────────────────────────────────────────────
// One post at a time, start to finish:
//   look up → download every image → save → record in ledger.
// A post is recorded only when its outcome is final, so pausing, closing the
// tab or a crash leaves it pending and it is simply picked up next time.

import type { Ledger, ParsedLink, PostRecord } from '../types';
import {
  ExpiredLinkError,
  PermanentError,
  extractPost,
  fetchImage,
  isAbort,
} from './api';
import type { FolderWriter, ZipBatch } from './destination';
import { extensionFor, filenameFor, pendingLinks } from './ledger';

const IMAGE_CONCURRENCY = 3;
const MANIFEST_EVERY = 10;

export interface RunOptions {
  signal: AbortSignal;
  /** Re-read each step so filters/ledger changes are always respected. */
  getLinks: () => ParsedLink[];
  getLedger: () => Ledger;
  /** Persist final records (store + IndexedDB). */
  commit: (records: PostRecord[]) => Promise<void>;
  folder: FolderWriter | null;
  zip: ZipBatch | null;
  /** Reserve the next ZIP part number. */
  nextZipPart: () => number;
  onPostStart?: (link: ParsedLink, title?: string) => void;
  onPhoto?: (blob: Blob, filename: string) => void;
  /** Every post outcome, including ZIP posts that are staged but not saved yet. */
  onPostDone?: (record: PostRecord, staged: boolean) => void;
}

export async function runDownloads(opts: RunOptions): Promise<void> {
  const { signal, folder, zip } = opts;
  const triedThisRun = new Set<string>();
  let sinceManifest = 0;

  try {
    while (!signal.aborted) {
      const next = pendingLinks(opts.getLinks(), opts.getLedger(), triedThisRun)[0];
      if (!next) break;
      triedThisRun.add(next.id);
      opts.onPostStart?.(next);

      let record: PostRecord;
      try {
        record = await processPost(next, opts);
      } catch (err) {
        if (isAbort(err)) break;
        const prev = opts.getLedger()[next.id];
        record = {
          postId: next.id,
          status: 'failed',
          updatedAt: Date.now(),
          date: next.date,
          error: err instanceof Error ? err.message : 'Download failed',
          attempts: (prev?.attempts ?? 0) + 1,
        };
      }

      const staged = record.status === 'done' && !!zip;
      opts.onPostDone?.(record, staged);
      if (staged) {
        zip!.stagePost(record);
        if (zip!.isFull) await opts.commit(await zip!.save(opts.nextZipPart()));
      } else {
        await opts.commit([record]);
      }

      if (folder && ++sinceManifest >= MANIFEST_EVERY) {
        sinceManifest = 0;
        void folder.writeManifest(opts.getLedger());
      }
    }
  } finally {
    // Pause, finish or error: anything staged in the ZIP gets saved now.
    if (zip && zip.stagedCount > 0) {
      await opts.commit(await zip.save(opts.nextZipPart()));
    }
    if (folder) await folder.writeManifest(opts.getLedger());
  }
}

async function processPost(link: ParsedLink, opts: RunOptions): Promise<PostRecord> {
  const { signal } = opts;
  const data = await extractPost(link.url, signal);
  const base = {
    postId: link.id,
    date: link.date,
    title: data.title?.slice(0, 200) || undefined,
    author: data.author || link.authorHandle || undefined,
  };
  opts.onPostStart?.(link, base.title);

  if (data.type !== 'slideshow' || !data.images?.length) {
    return { ...base, status: 'video', updatedAt: Date.now() };
  }

  let urls = data.images;
  let refresh: Promise<string[]> | null = null;
  const refreshUrls = () => {
    refresh ??= extractPost(link.url, signal).then((fresh) => {
      if (fresh.type !== 'slideshow' || !fresh.images?.length) {
        throw new PermanentError('Post is no longer a slideshow.');
      }
      urls = fresh.images;
      return urls;
    });
    return refresh;
  };

  const files: string[] = new Array(urls.length);
  const blobs: Blob[] = new Array(urls.length);

  await pool(urls.length, IMAGE_CONCURRENCY, async (i) => {
    let blob: Blob;
    try {
      blob = await fetchImage(urls[i], signal);
    } catch (err) {
      if (!(err instanceof ExpiredLinkError)) throw err;
      const fresh = await refreshUrls();
      if (!fresh[i]) throw new PermanentError(`Image ${i + 1} is missing after refreshing the post.`);
      blob = await fetchImage(fresh[i], signal);
    }
    const filename = filenameFor(link, i, extensionFor(blob.type));
    if (opts.folder) await opts.folder.write(filename, blob);
    files[i] = filename;
    blobs[i] = blob;
    opts.onPhoto?.(blob, filename);
  });

  // Only a fully downloaded slideshow goes into the ZIP part.
  if (opts.zip) files.forEach((name, i) => opts.zip!.addFile(name, blobs[i]));

  return { ...base, status: 'done', files, updatedAt: Date.now() };
}

/** Run `task(i)` for i in [0, count) with bounded concurrency; first error wins. */
async function pool(count: number, limit: number, task: (i: number) => Promise<void>): Promise<void> {
  let next = 0;
  let failure: unknown = null;
  const worker = async () => {
    while (failure === null && next < count) {
      const i = next++;
      try {
        await task(i);
      } catch (err) {
        failure ??= err;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, count) }, worker));
  if (failure !== null) throw failure;
}
