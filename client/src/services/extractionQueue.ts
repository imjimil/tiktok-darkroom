// ──────────────────────────────────────────────
// TikTok Darkroom — Extraction Queue Service
// ──────────────────────────────────────────────
// Manages concurrent extraction and download of
// TikTok slideshow images via the backend API.

import type { ParsedLink, ExtractionResult, SlideshowItem, PersistedDownload, FailedItem, ApiResponse } from '../types';
import { FileSystemService, fileSystemService } from './fileSystem';

const API_BASE = '/api';
const MAX_CONCURRENT = 3;

type ProgressCallback = (update: QueueUpdate) => void;

export interface QueueUpdate {
  phase: 'identifying' | 'downloading';
  current: number;
  total: number;
  item?: string;
  result?: {
    type: 'slideshow' | 'video' | 'error';
    slideshow?: SlideshowItem;
    downloaded?: PersistedDownload;
    failed?: FailedItem;
  };
}

/**
 * Phase 1: Identify which links are slideshows
 */
export async function identifySlideshows(
  links: ParsedLink[],
  onProgress: ProgressCallback,
  signal?: AbortSignal,
): Promise<{ slideshows: SlideshowItem[]; videos: string[]; failed: FailedItem[] }> {
  const slideshows: SlideshowItem[] = [];
  const videos: string[] = [];
  const failed: FailedItem[] = [];

  // Process in batches with limited concurrency
  for (let i = 0; i < links.length; i += MAX_CONCURRENT) {
    if (signal?.aborted) break;

    const batch = links.slice(i, i + MAX_CONCURRENT);
    const results = await Promise.allSettled(
      batch.map(async (link) => {
        const response = await fetch(`${API_BASE}/extract`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: link.url }),
          signal,
        });

        const json = (await response.json()) as ApiResponse<ExtractionResult>;

        if (!json.success || !json.data) {
          throw new Error(json.error || 'Extraction failed');
        }

        return { link, data: json.data };
      })
    );

    for (let j = 0; j < results.length; j++) {
      const result = results[j];
      const link = batch[j];

      if (result.status === 'fulfilled') {
        const { data } = result.value;

        if (data.type === 'slideshow' && data.images && data.images.length > 0) {
          const slideshow: SlideshowItem = {
            link,
            images: data.images,
            title: data.title || '',
            author: data.author || '',
            createTime: data.createTime || 0,
          };
          slideshows.push(slideshow);

          onProgress({
            phase: 'identifying',
            current: i + j + 1,
            total: links.length,
            item: link.id,
            result: { type: 'slideshow', slideshow },
          });
        } else if (data.type === 'video') {
          videos.push(link.id);
          onProgress({
            phase: 'identifying',
            current: i + j + 1,
            total: links.length,
            item: link.id,
            result: { type: 'video' },
          });
        } else {
          const failedItem: FailedItem = {
            url: link.url,
            postId: link.id,
            error: data.error || 'Unknown error',
            phase: 'identify',
          };
          failed.push(failedItem);
          onProgress({
            phase: 'identifying',
            current: i + j + 1,
            total: links.length,
            item: link.id,
            result: { type: 'error', failed: failedItem },
          });
        }
      } else {
        const failedItem: FailedItem = {
          url: link.url,
          postId: link.id,
          error: result.reason?.message || 'Network error',
          phase: 'identify',
        };
        failed.push(failedItem);
        onProgress({
          phase: 'identifying',
          current: i + j + 1,
          total: links.length,
          item: link.id,
          result: { type: 'error', failed: failedItem },
        });
      }
    }
  }

  return { slideshows, videos, failed };
}

/**
 * Phase 2: Download images from confirmed slideshows
 */
export async function downloadSlideshowImages(
  slideshows: SlideshowItem[],
  onProgress: ProgressCallback,
  signal?: AbortSignal,
  archiveHandle?: string | null,
): Promise<{ downloaded: PersistedDownload[]; failed: FailedItem[] }> {
  const downloaded: PersistedDownload[] = [];
  const failed: FailedItem[] = [];

  const totalImages = slideshows.reduce((sum, s) => sum + s.images.length, 0);
  let current = 0;

  // Track which slideshows have been refreshed already this run so we don't
  // re-extract the same one for every image in the carousel.
  const refreshed = new Map<string, string[]>();

  for (const slideshow of slideshows) {
    if (signal?.aborted) break;

    for (let imgIndex = 0; imgIndex < slideshow.images.length; imgIndex++) {
      if (signal?.aborted) break;

      const refreshedList = refreshed.get(slideshow.link.id);
      const imageUrl =
        refreshedList?.[imgIndex] ?? slideshow.images[imgIndex];
      const filename = FileSystemService.generateFilename(
        slideshow.link.date,
        slideshow.link.id,
        imgIndex,
      );

      try {
        const blob = await downloadOneWithRefresh({
          imageUrl,
          link: slideshow.link,
          imgIndex,
          signal,
          onRefresh: (freshImages) => {
            refreshed.set(slideshow.link.id, freshImages);
          },
        });
        await fileSystemService.writeImage(filename, blob);

        const item: PersistedDownload = {
          postId: slideshow.link.id,
          index: imgIndex,
          filename,
          date: slideshow.link.date,
          source: slideshow.link.source,
          authorHandle: slideshow.link.authorHandle ?? slideshow.author ?? undefined,
          downloadedAt: Date.now(),
          archiveHandle: archiveHandle ?? null,
        };

        downloaded.push(item);
        current++;

        onProgress({
          phase: 'downloading',
          current,
          total: totalImages,
          item: filename,
          result: { type: 'slideshow', downloaded: item },
        });
      } catch (err) {
        const failedItem: FailedItem = {
          url: imageUrl,
          postId: slideshow.link.id,
          error: err instanceof Error ? err.message : 'Download failed',
          phase: 'download',
        };
        failed.push(failedItem);
        current++;

        onProgress({
          phase: 'downloading',
          current,
          total: totalImages,
          item: filename,
          result: { type: 'error', failed: failedItem },
        });
      }
    }
  }

  return { downloaded, failed };
}

/**
 * Download a single image through the proxy. If the proxy returns a
 * "URL expired / signed" failure (403/410), re-call /extract for the
 * original TikTok URL to get a fresh image list and retry exactly once.
 */
async function downloadOneWithRefresh({
  imageUrl,
  link,
  imgIndex,
  signal,
  onRefresh,
}: {
  imageUrl: string;
  link: ParsedLink;
  imgIndex: number;
  signal?: AbortSignal;
  onRefresh: (freshImages: string[]) => void;
}): Promise<Blob> {
  const proxyUrl = `${API_BASE}/proxy-image?url=${encodeURIComponent(imageUrl)}`;
  const response = await fetch(proxyUrl, { signal });
  if (response.ok) return response.blob();

  // Only retry on the statuses that smell like expired/signed CDN URLs.
  if (!RETRYABLE_STATUSES.has(response.status)) {
    throw new Error(`HTTP ${response.status}`);
  }

  // Re-extract this post to get a fresh image list.
  const refreshResponse = await fetch(`${API_BASE}/extract`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: link.url }),
    signal,
  });
  const refreshJson = (await refreshResponse.json()) as ApiResponse<ExtractionResult>;
  if (!refreshJson.success || !refreshJson.data || refreshJson.data.type !== 'slideshow' || !refreshJson.data.images) {
    throw new Error(`HTTP ${response.status} (refresh failed)`);
  }
  const freshImages = refreshJson.data.images;
  onRefresh(freshImages);

  const freshUrl = freshImages[imgIndex];
  if (!freshUrl) throw new Error(`HTTP ${response.status} (image index ${imgIndex} missing on refresh)`);

  const retryUrl = `${API_BASE}/proxy-image?url=${encodeURIComponent(freshUrl)}`;
  const retry = await fetch(retryUrl, { signal });
  if (!retry.ok) throw new Error(`HTTP ${retry.status} after refresh`);
  return retry.blob();
}

const RETRYABLE_STATUSES = new Set([403, 410, 401, 451]);
