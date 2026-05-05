// ──────────────────────────────────────────────
// TikTok Darkroom — Extraction Queue Service
// ──────────────────────────────────────────────
// Manages concurrent extraction and download of
// TikTok slideshow images via the backend API.

import type { ParsedLink, ExtractionResult, SlideshowItem, DownloadedImage, FailedItem, ApiResponse } from '../types';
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
    downloaded?: DownloadedImage;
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
): Promise<{ downloaded: DownloadedImage[]; failed: FailedItem[] }> {
  const downloaded: DownloadedImage[] = [];
  const failed: FailedItem[] = [];

  // Count total images
  const totalImages = slideshows.reduce((sum, s) => sum + s.images.length, 0);
  let current = 0;

  for (const slideshow of slideshows) {
    if (signal?.aborted) break;

    for (let imgIndex = 0; imgIndex < slideshow.images.length; imgIndex++) {
      if (signal?.aborted) break;

      const imageUrl = slideshow.images[imgIndex];
      const filename = FileSystemService.generateFilename(
        slideshow.link.date,
        slideshow.link.id,
        imgIndex
      );

      try {
        // Fetch image through our proxy
        const proxyUrl = `${API_BASE}/proxy-image?url=${encodeURIComponent(imageUrl)}`;
        const response = await fetch(proxyUrl, { signal });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const blob = await response.blob();

        // Write to disk
        await fileSystemService.writeImage(filename, blob);

        // Create object URL for display
        const blobUrl = URL.createObjectURL(blob);

        const item: DownloadedImage = {
          postId: slideshow.link.id,
          index: imgIndex,
          filename,
          blobUrl,
          date: slideshow.link.date,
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

  // Finalize ZIP if using fallback is now handled by the caller
  return { downloaded, failed };
}
