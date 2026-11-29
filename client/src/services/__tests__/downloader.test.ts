import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runDownloads } from '../downloader';
import type { Ledger, ParsedLink, PostRecord } from '../../types';

const links: ParsedLink[] = ['1', '2', '3'].map((id) => ({
  id, url: `https://www.tiktokv.com/share/video/${id}/`, date: '2024-01-0' + id + ' 00:00:00', timestamp: Number(id), source: 'favorites',
}));

type Post = { type: 'slideshow' | 'video' | 'error'; images?: string[]; error?: string };
let posts: Record<string, Post>;
let imageStatus: Record<string, number>;

function mockFetch() {
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (input === '/api/extract') {
      const { url } = JSON.parse(String(init!.body));
      const id = url.match(/video\/(\d+)/)[1];
      return new Response(JSON.stringify({ success: true, data: { ...posts[id], postId: id } }), { status: 200 });
    }
    const img = decodeURIComponent(input.split('url=')[1]);
    const status = imageStatus[img] ?? 200;
    return status === 200
      ? new Response(new Blob(['x'], { type: 'image/webp' }), { status: 200 })
      : new Response('no', { status });
  }));
}

function harness() {
  let ledger: Ledger = {};
  const written: string[] = [];
  const commit = vi.fn(async (records: PostRecord[]) => {
    ledger = { ...ledger };
    for (const r of records) ledger[r.postId] = r;
  });
  const folder = {
    write: vi.fn(async (name: string) => { written.push(name); }),
    writeManifest: vi.fn(async () => {}),
  };
  return { commit, folder, written, getLedger: () => ledger };
}

beforeEach(() => {
  vi.useRealTimers();
  posts = {
    '1': { type: 'slideshow', images: ['https://p16.tiktokcdn.com/a', 'https://p16.tiktokcdn.com/b'] },
    '2': { type: 'video' },
    '3': { type: 'slideshow', images: ['https://p16.tiktokcdn.com/c'] },
  };
  imageStatus = {};
  mockFetch();
});

describe('runDownloads', () => {
  it('downloads every slideshow image and records each post once', async () => {
    const h = harness();
    await runDownloads({
      signal: new AbortController().signal, getLinks: () => links, getLedger: h.getLedger,
      commit: h.commit, folder: h.folder as never, zip: null, nextZipPart: () => 1,
    });
    const l = h.getLedger();
    expect(l['1']).toMatchObject({ status: 'done', files: ['2024-01-01_1_01.webp', '2024-01-01_1_02.webp'] });
    expect(l['2'].status).toBe('video');
    expect(l['3'].status).toBe('done');
    expect(h.written.sort()).toEqual(['2024-01-01_1_01.webp', '2024-01-01_1_02.webp', '2024-01-03_3_01.webp']);
    expect(h.folder.writeManifest).toHaveBeenCalled();
  });

  it('a permanently missing image fails the post; others continue', async () => {
    imageStatus['https://p16.tiktokcdn.com/b'] = 404;
    const h = harness();
    await runDownloads({
      signal: new AbortController().signal, getLinks: () => links, getLedger: h.getLedger,
      commit: h.commit, folder: h.folder as never, zip: null, nextZipPart: () => 1,
    });
    expect(h.getLedger()['1']).toMatchObject({ status: 'failed', attempts: 1 });
    expect(h.getLedger()['3'].status).toBe('done');
  });

  it('pausing never records the in-flight post as failed', async () => {
    // 4 images, 3 at a time: the 4th is still pending when the pause lands.
    posts['1'] = { type: 'slideshow', images: ['a', 'b', 'c', 'd'].map((x) => `https://p16.tiktokcdn.com/${x}`) };
    const h = harness();
    const ctrl = new AbortController();
    h.folder.write.mockImplementation(async () => { ctrl.abort(); });
    await runDownloads({
      signal: ctrl.signal, getLinks: () => links, getLedger: h.getLedger,
      commit: h.commit, folder: h.folder as never, zip: null, nextZipPart: () => 1,
    });
    const l = h.getLedger();
    expect(l['1']).toBeUndefined(); // still pending → picked up on resume
    expect(Object.values(l).some((r) => r.status === 'failed')).toBe(false);
  });

  it('ZIP: posts count as done only after the part is saved', async () => {
    const h = harness();
    const saved: PostRecord[][] = [];
    const zip = {
      staged: [] as PostRecord[],
      get stagedCount() { return this.staged.length; },
      get isFull() { return false; },
      addPost: vi.fn(function (this: { staged: PostRecord[] }, r: PostRecord, _files: unknown[]) { this.staged.push(r); }),
      save: vi.fn(async function (this: { staged: PostRecord[] }) {
        // At save time nothing has been committed as done yet.
        expect(Object.values(h.getLedger()).filter((r) => r.status === 'done')).toHaveLength(0);
        const out = this.staged; this.staged = []; saved.push(out); return out;
      }),
    };
    await runDownloads({
      signal: new AbortController().signal, getLinks: () => links, getLedger: h.getLedger,
      commit: h.commit, folder: null, zip: zip as never, nextZipPart: () => 1,
    });
    expect(saved).toHaveLength(1);
    expect(saved[0].map((r) => r.postId).sort()).toEqual(['1', '3']);
    expect(h.getLedger()['1'].status).toBe('done');
    const filesAdded = zip.addPost.mock.calls.flatMap((c) => (c[1]));
    expect(filesAdded).toHaveLength(3);
  });

  it('expired image link refreshes the post once and retries', async () => {
    let calls = 0;
    posts['1'] = { type: 'slideshow', images: ['https://p16.tiktokcdn.com/old'] };
    imageStatus['https://p16.tiktokcdn.com/old'] = 403;
    const realFetch = globalThis.fetch as ReturnType<typeof vi.fn>;
    vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/extract' && JSON.parse(String(init!.body)).url.includes('/1/') && ++calls === 2) {
        posts['1'] = { type: 'slideshow', images: ['https://p16.tiktokcdn.com/new'] };
      }
      return realFetch(input, init);
    }));
    const h = harness();
    await runDownloads({
      signal: new AbortController().signal, getLinks: () => [links[0]], getLedger: h.getLedger,
      commit: h.commit, folder: h.folder as never, zip: null, nextZipPart: () => 1,
    });
    expect(h.getLedger()['1'].status).toBe('done');
  });
});
