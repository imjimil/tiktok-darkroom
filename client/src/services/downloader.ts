// ──────────────────────────────────────────────
// TikTok Darkroom — Downloader
// ──────────────────────────────────────────────
// Three posts at a time, each start to finish:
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

/** Posts in flight at once. The server spaces TikWM calls ~1.1s apart. */
const POST_CONCURRENCY = 3;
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
  const claimed = new Set<string>();
  let sinceManifest = 0;
  let fatal: unknown = null;

  // Claiming is synchronous, so two workers can never take the same post.
  const claim = (): ParsedLink | null => {
    const next = pendingLinks(opts.getLinks(), opts.getLedger(), claimed)[0] ?? null;
    if (next) claimed.add(next.id);
    return next;
  };

  const worker = async () => {
    while (!signal.aborted && fatal === null) {
      const next = claim();
      if (!next) return;
      opts.onPostStart?.(next);

      let outcome: PostOutcome;
      try {
        outcome = await processPost(next, opts);
      } catch (err) {
        if (isAbort(err)) return;
        const prev = opts.getLedger()[next.id];
        outcome = {
          record: {
            postId: next.id,
            status: 'failed',
            updatedAt: Date.now(),
            date: next.date,
            error: err instanceof Error ? err.message : 'Download failed',
            attempts: (prev?.attempts ?? 0) + 1,
          },
          files: [],
        };
      }

      const { record } = outcome;
      const staged = record.status === 'done' && !!zip;
      opts.onPostDone?.(record, staged);
      if (staged) {
        zip!.addPost(record, outcome.files);
        if (zip!.isFull) await opts.commit(await zip!.save(opts.nextZipPart()));
      } else {
        await opts.commit([record]);
      }

      if (folder && ++sinceManifest >= MANIFEST_EVERY) {
        sinceManifest = 0;
        void folder.writeManifest(opts.getLedger());
      }
    }
  };

  try {
    await Promise.all(
      Array.from({ length: POST_CONCURRENCY }, () =>
        worker().catch((err) => {
          fatal ??= err;
        }),
      ),
    );
    if (fatal !== null) throw fatal;
  } finally {
    // Pause, finish or error: anything staged in the ZIP gets saved now.
    if (zip && zip.stagedCount > 0) {
      await opts.commit(await zip.save(opts.nextZipPart()));
    }
    if (folder) await folder.writeManifest(opts.getLedger());
  }
}

interface PostOutcome {
  record: PostRecord;
  /** Image files, kept only for ZIP mode (folder mode writes them directly). */
  files: Array<{ name: string; blob: Blob }>;
}

async function processPost(link: ParsedLink, opts: RunOptions): Promise<PostOutcome> {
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
    return { record: { ...base, status: 'video', updatedAt: Date.now() }, files: [] };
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

  return {
    record: { ...base, status: 'done', files, updatedAt: Date.now() },
    // Only a fully downloaded slideshow reaches the ZIP part.
    files: opts.zip ? files.map((name, i) => ({ name, blob: blobs[i] })) : [],
  };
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
