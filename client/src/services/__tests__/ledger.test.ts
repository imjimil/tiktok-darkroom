import { describe, expect, it } from 'vitest';
import {
  extensionFor,
  filenameFor,
  mergeRecords,
  parseManifest,
  pendingLinks,
  selectLinks,
  serializeManifest,
  summarize,
} from '../ledger';
import { toTimestamp } from '../parser';
import type { Ledger, LoadedSource, ParsedLink } from '../../types';

const link = (id: string, date: string, source: ParsedLink['source'] = 'favorites'): ParsedLink => ({
  id, url: `https://www.tiktokv.com/share/video/${id}/`, date, timestamp: toTimestamp(date), source,
});

const source: LoadedSource = {
  kind: 'export', fileName: 'x.json', handle: 'me',
  favorites: [link('1', '2024-01-01 10:00:00'), link('2', '2024-03-09 21:30:00')],
  likes: [link('2', '2024-03-01 00:00:00', 'likes'), link('3', '2023-05-05 05:05:05', 'likes')],
};

describe('selectLinks', () => {
  it('uses favorites only by default and sorts newest first', () => {
    const out = selectLinks(source, { includeFavorites: true, includeLikes: false, range: 'all' });
    expect(out.map((l) => l.id)).toEqual(['2', '1']);
  });
  it('dedupes favorites + likes, favorites win', () => {
    const out = selectLinks(source, { includeFavorites: true, includeLikes: true, range: 'all' });
    expect(out.map((l) => l.id).sort()).toEqual(['1', '2', '3']);
    expect(out.find((l) => l.id === '2')!.source).toBe('favorites');
  });
  it('applies time range', () => {
    const now = toTimestamp('2024-03-20 00:00:00');
    const out = selectLinks(source, { includeFavorites: true, includeLikes: true, range: '30d' }, now);
    expect(out.map((l) => l.id)).toEqual(['2']);
  });
});

describe('queue', () => {
  const links = selectLinks(source, { includeFavorites: true, includeLikes: true, range: 'all' });
  const ledger: Ledger = {
    '1': { postId: '1', status: 'done', updatedAt: 1, files: ['a', 'b'] },
    '2': { postId: '2', status: 'failed', updatedAt: 1 },
    '3': { postId: '3', status: 'video', updatedAt: 1 },
  };
  it('queues everything not done or video — failed is retried', () => {
    expect(pendingLinks(links, ledger).map((l) => l.id)).toEqual(['2']);
  });
  it('skips posts already tried this run', () => {
    expect(pendingLinks(links, ledger, new Set(['2']))).toEqual([]);
  });
  it('summarizes', () => {
    expect(summarize(links, ledger)).toEqual({ total: 3, toDownload: 1, saved: 1, videos: 1, failed: 1, photos: 2 });
  });
});

describe('dates and filenames', () => {
  it('treats export dates as UTC', () => {
    expect(toTimestamp('2024-03-09 21:30:00')).toBe(Date.UTC(2024, 2, 9, 21, 30));
    expect(toTimestamp('2024-03-09 21:30:00 UTC')).toBe(Date.UTC(2024, 2, 9, 21, 30));
  });
  it('never shifts the filename date', () => {
    expect(filenameFor({ id: '77', date: '2024-03-09 21:30:00' }, 0, 'jpg')).toBe('2024-03-09_77_01.jpg');
    expect(filenameFor({ id: '77', date: '' }, 11, 'webp')).toBe('unknown_77_12.webp');
  });
  it('maps content types to extensions', () => {
    expect(extensionFor('image/webp')).toBe('webp');
    expect(extensionFor('image/jpeg; charset=x')).toBe('jpg');
    expect(extensionFor(null)).toBe('jpg');
  });
});

describe('manifest', () => {
  it('round-trips done + video, drops failed', () => {
    const ledger: Ledger = {
      a: { postId: 'a', status: 'done', updatedAt: 5, files: ['f'] },
      b: { postId: 'b', status: 'video', updatedAt: 5 },
      c: { postId: 'c', status: 'failed', updatedAt: 5 },
    };
    expect(parseManifest(serializeManifest(ledger)).map((r) => r.postId)).toEqual(['a', 'b']);
  });
  it('reads the old v1 manifest as done posts', () => {
    const v1 = JSON.stringify({
      schemaVersion: 1, archiveHandle: 'me', generatedAt: 1,
      entries: [
        { postId: 'p', index: 0, filename: 'p1.jpg', date: 'd' },
        { postId: 'p', index: 1, filename: 'p2.jpg', date: 'd' },
      ],
    });
    expect(parseManifest(v1)).toEqual([{ postId: 'p', status: 'done', updatedAt: 0, date: 'd', files: ['p1.jpg', 'p2.jpg'] }]);
  });
  it('ignores garbage', () => {
    expect(parseManifest('not json')).toEqual([]);
  });
  it('merge: done beats failed regardless of time', () => {
    const base: Ledger = { a: { postId: 'a', status: 'failed', updatedAt: 99 } };
    const { ledger, changed } = mergeRecords(base, [{ postId: 'a', status: 'done', updatedAt: 1 }]);
    expect(ledger.a.status).toBe('done');
    expect(changed).toHaveLength(1);
    expect(mergeRecords(ledger, [{ postId: 'a', status: 'failed', updatedAt: 500 }]).changed).toHaveLength(0);
  });
});

describe('compare with an older export', () => {
  const newer: LoadedSource = {
    kind: 'export', fileName: 'new.json', handle: 'me',
    favorites: [link('1', '2024-01-01 10:00:00'), link('2', '2024-02-01 10:00:00'), link('4', '2024-03-01 10:00:00')],
    likes: [link('5', '2024-03-01 10:00:00', 'likes')],
    // Old export: 1 was a favorite, 4 was only *liked*, 9 is gone now.
    baseline: { fileName: 'old.json', handle: 'me', latestAt: 0, favoriteIds: ['1', '9'], likeIds: ['4', '5'] },
  };
  const favOnly = { includeFavorites: true, includeLikes: false, range: 'all' as const };

  it('downloads only posts not in the older export', async () => {
    const { queueLinks } = await import('../ledger');
    expect(queueLinks(newer, favOnly, {}).map((l) => l.id).sort()).toEqual(['2', '4']);
  });
  it('a post only liked before but bookmarked now still counts as new', async () => {
    const { queueLinks } = await import('../ledger');
    expect(queueLinks(newer, favOnly, {}).some((l) => l.id === '4')).toBe(true);
  });
  it('a post that failed before is retried even if the older export had it', async () => {
    const { queueLinks } = await import('../ledger');
    const ledger: Ledger = { '1': { postId: '1', status: 'failed', updatedAt: 1 } };
    expect(queueLinks(newer, favOnly, ledger).map((l) => l.id).sort()).toEqual(['1', '2', '4']);
  });
  it('compares counts', async () => {
    const { baselineIds, compareExports, selectLinks } = await import('../ledger');
    const ids = baselineIds(newer.kind === 'export' ? newer.baseline : null, favOnly);
    expect(compareExports(selectLinks(newer, favOnly), ids, {})).toEqual({ added: 2, inBoth: 1, removed: 1, retrying: 0 });
  });
});
