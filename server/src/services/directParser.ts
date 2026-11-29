// ──────────────────────────────────────────────
// TikTok Darkroom — Direct Page Parser (Fallback)
// ──────────────────────────────────────────────
// If TikWM is down, we try fetching the TikTok page directly
// and extracting the __UNIVERSAL_DATA_FOR_REHYDRATION__ JSON.

import type { ExtractionResult } from '../types/index.js';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/**
 * Attempts to extract slideshow images by fetching the TikTok page directly
 * and parsing the embedded rehydration JSON.
 */
export async function extractDirect(url: string): Promise<ExtractionResult> {
  try {
    // Normalize URL to canonical tiktok.com format
    const normalizedUrl = normalizeUrl(url);

    const response = await fetch(normalizedUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      return {
        type: 'error',
        error: `Direct fetch returned HTTP ${response.status}`,
      };
    }

    const html = await response.text();

    // Strategy 1: __UNIVERSAL_DATA_FOR_REHYDRATION__
    const rehydrationMatch = html.match(
      /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/
    );

    if (rehydrationMatch?.[1]) {
      const result = parseRehydrationData(rehydrationMatch[1]);
      if (result) return result;
    }

    // Strategy 2: __NEXT_DATA__
    const nextDataMatch = html.match(
      /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
    );

    if (nextDataMatch?.[1]) {
      const result = parseNextData(nextDataMatch[1]);
      if (result) return result;
    }

    // Strategy 3: Search for SIGI_STATE or similar JSON blobs
    const sigiMatch = html.match(
      /<script[^>]*id="SIGI_STATE"[^>]*>([\s\S]*?)<\/script>/
    );

    if (sigiMatch?.[1]) {
      const result = parseSigiState(sigiMatch[1]);
      if (result) return result;
    }

    return {
      type: 'error',
      error: 'Could not find embedded data in page HTML. TikTok may have changed their page structure.',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return {
      type: 'error',
      error: `Direct extraction failed: ${message}`,
    };
  }
}

function normalizeUrl(url: string): string {
  // Convert tiktokv.com/share/video/<id> → tiktok.com format
  // The share URLs typically redirect, so we just use them as-is
  // but ensure HTTPS
  if (!url.startsWith('http')) {
    url = 'https://' + url;
  }
  return url;
}

function parseRehydrationData(jsonStr: string): ExtractionResult | null {
  try {
    const data = JSON.parse(jsonStr);

    // Navigate to the item detail
    // Path: __DEFAULT_SCOPE__["webapp.video-detail"].itemInfo.itemStruct
    const scope = data['__DEFAULT_SCOPE__'];
    const videoDetail = scope?.['webapp.video-detail'];
    const itemStruct = videoDetail?.itemInfo?.itemStruct;

    if (!itemStruct) return null;

    return extractFromItemStruct(itemStruct);
  } catch {
    return null;
  }
}

function parseNextData(jsonStr: string): ExtractionResult | null {
  try {
    const data = JSON.parse(jsonStr);
    const itemStruct = data?.props?.pageProps?.itemInfo?.itemStruct;
    if (!itemStruct) return null;
    return extractFromItemStruct(itemStruct);
  } catch {
    return null;
  }
}

function parseSigiState(jsonStr: string): ExtractionResult | null {
  try {
    const data = JSON.parse(jsonStr);
    // SIGI_STATE stores items in ItemModule
    const items = data?.ItemModule;
    if (!items) return null;

    // Get the first (and usually only) item
    const firstKey = Object.keys(items)[0];
    if (!firstKey) return null;

    return extractFromItemStruct(items[firstKey]);
  } catch {
    return null;
  }
}

function extractFromItemStruct(item: Record<string, unknown>): ExtractionResult {
  const postId = (item.id as string) || '';
  const title = (item.desc as string) || '';
  const author = (item.author as Record<string, unknown>)?.uniqueId as string || '';
  const createTime = (item.createTime as number) || 0;

  // Check for image_post_info (slideshow)
  const imagePostInfo = item.imagePost as Record<string, unknown> | undefined;

  if (imagePostInfo) {
    const images = imagePostInfo.images as Array<Record<string, unknown>> | undefined;
    if (images && images.length > 0) {
      const imageUrls = images.map((img) => {
        const displayImage = img.imageURL as Record<string, unknown>;
        const urlList = displayImage?.urlList as string[];
        return urlList?.[0] || '';
      }).filter(Boolean);

      if (imageUrls.length > 0) {
        return {
          type: 'slideshow',
          images: imageUrls,
          postId,
          title,
          author,
          createTime,
        };
      }
    }
  }

  return { type: 'video', postId, title, author };
}
