// ──────────────────────────────────────────────
// TikTok Darkroom — TikWM API Client (Primary)
// ──────────────────────────────────────────────
// This is the SnapTik-style approach: call TikWM's free API
// which handles all TikTok bot-detection and CDN resolution.
// For slideshows, the response includes an `images` array
// with direct, watermark-free CDN URLs.

import type {
  CreatorFeedItem,
  CreatorFeedPage,
  CreatorProfile,
  ExtractionResult,
} from '../types/index.js';

const TIKWM_API = 'https://www.tikwm.com/api/';
const TIKWM_USER_POSTS = 'https://www.tikwm.com/api/user/posts';
const TIKWM_USER_INFO = 'https://www.tikwm.com/api/user/info';

interface TikWMResponse {
  code: number;
  msg: string;
  data?: {
    id: string;
    title: string;
    create_time: number;
    author?: {
      id: string;
      unique_id: string;
      nickname: string;
    };
    images?: string[];         // Present for slideshows — direct CDN URLs
    play?: string;             // Present for videos — video URL
    duration?: number;
    // ... other fields we don't need
  };
}

export async function extractFromTikWM(url: string): Promise<ExtractionResult> {
  try {
    let json: TikWMResponse | null = null;
    for (let attempt = 0; attempt < RATE_LIMIT_RETRIES; attempt++) {
      const response = await fetchWithRetry(TIKWM_API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
        },
        body: `url=${encodeURIComponent(url)}&hd=1`,
      });

      if (!response.ok) {
        return {
          type: 'error',
          error: humanizeTikwmStatus(response.status, 'post'),
        };
      }

      json = (await response.json()) as TikWMResponse;
      if (json.code === 0 || !isRateLimitMessage(json.msg)) break;
      await sleep(1200 * (attempt + 1));
    }

    if (!json) {
      return { type: 'error', error: 'TikWM returned no response' };
    }

    if (json.code !== 0 || !json.data) {
      return {
        type: 'error',
        error: json.msg || 'TikWM returned an unexpected response',
      };
    }

    const { data } = json;

    // Slideshow detection: data.images exists and is non-empty
    if (data.images && data.images.length > 0) {
      return {
        type: 'slideshow',
        images: data.images,
        postId: data.id,
        title: data.title,
        author: data.author?.unique_id,
        createTime: data.create_time,
      };
    }

    // It's a regular video — we skip these
    return {
      type: 'video',
      postId: data.id,
      title: data.title,
      author: data.author?.unique_id,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown TikWM error';
    return {
      type: 'error',
      error: `TikWM request failed: ${message}`,
    };
  }
}

// ── Creator lookup ───────────────────────────

interface TikWMUserInfoResponse {
  code: number;
  msg: string;
  data?: {
    user?: {
      id?: string;
      uniqueId?: string;
      nickname?: string;
      avatarLarger?: string;
      avatarMedium?: string;
      avatarThumb?: string;
      signature?: string;
    };
    stats?: {
      followerCount?: number;
      videoCount?: number;
    };
  };
}

interface TikWMUserPostsResponse {
  code: number;
  msg: string;
  data?: {
    videos?: Array<{
      video_id?: string;
      aweme_id?: string;
      title?: string;
      create_time?: number;
      images?: string[];
      image_post_info?: { images?: unknown[] };
      play?: string;
      duration?: number;
      author?: { unique_id?: string; nickname?: string };
    }>;
    cursor?: string | number;
    hasMore?: boolean;
    has_more?: boolean;
  };
}

export async function fetchUserInfo(handle: string): Promise<CreatorProfile> {
  const response = await fetchWithRetry(
    `${TIKWM_USER_INFO}?unique_id=${encodeURIComponent(handle)}`,
    { method: 'GET', headers: { Accept: 'application/json' } },
  );
  if (!response.ok) {
    throw new Error(humanizeTikwmStatus(response.status, 'profile'));
  }
  const json = (await response.json()) as TikWMUserInfoResponse;
  if (json.code !== 0 || !json.data?.user) {
    throw new Error(json.msg || 'Profile not found');
  }
  const user = json.data.user;
  const stats = json.data.stats;
  return {
    handle: user.uniqueId || handle,
    nickname: user.nickname || user.uniqueId || handle,
    avatarUrl: user.avatarLarger || user.avatarMedium || user.avatarThumb || null,
    bio: user.signature || null,
    followerCount: stats?.followerCount ?? null,
    totalPosts: stats?.videoCount ?? null,
  };
}

/**
 * Fetch one page of a creator's posts. Items are normalized to a small shape
 * the client can map into ParsedLink. Slideshows are flagged via `isSlideshow`.
 */
export async function fetchUserPostsPage(
  handle: string,
  cursor: string | null,
  count = 35,
): Promise<CreatorFeedPage> {
  const body = new URLSearchParams();
  body.set('unique_id', handle);
  body.set('count', String(count));
  if (cursor) body.set('cursor', cursor);

  const response = await fetchWithRetry(TIKWM_USER_POSTS, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(humanizeTikwmStatus(response.status, 'feed'));
  }

  const json = (await response.json()) as TikWMUserPostsResponse;
  if (json.code !== 0 || !json.data) {
    throw new Error(json.msg || 'Feed not available');
  }

  const items: CreatorFeedItem[] = (json.data.videos || []).map((v) => {
    const postId = v.video_id || v.aweme_id || '';
    const directImages = Array.isArray(v.images) ? v.images.length : 0;
    const nestedImages = Array.isArray(v.image_post_info?.images) ? v.image_post_info!.images!.length : 0;
    const imageCount = Math.max(directImages, nestedImages);
    const likelySlideshow = imageCount > 0 || (v.duration === 0 && !v.play);

    return {
      postId,
      // Use /video/<id> rather than /photo/<id> — TikTok redirects either way,
      // and /video/ is universally accepted by TikWM's extract endpoint.
      url: `https://www.tiktok.com/@${handle}/video/${postId}`,
      createTime: v.create_time ?? 0,
      likelySlideshow,
      imageCount,
      title: v.title ?? '',
    };
  });

  const nextCursor = json.data.cursor != null ? String(json.data.cursor) : null;
  const hasMore = Boolean(json.data.hasMore ?? json.data.has_more) && Boolean(nextCursor);

  return {
    handle,
    items,
    cursor: nextCursor,
    hasMore,
  };
}

// ──────────────────────────────────────────────
// Resilience helpers
// ──────────────────────────────────────────────
// TikWM's free gateway occasionally returns 502/503/504 under load.
// fetchWithRetry implements bounded exponential backoff so transient
// upstream blips don't propagate to the user.

const RETRYABLE_STATUSES = new Set([502, 503, 504, 522, 524]);
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 600;
const RATE_LIMIT_RETRIES = 3;

const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Bounded retry with exponential backoff. Every attempt has a hard timeout so
 * one hung upstream call can't stall the serialized rate-limiter queue.
 */
async function fetchWithRetry(input: string, init: RequestInit): Promise<Response> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(input, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      const isLastAttempt = attempt === MAX_ATTEMPTS - 1;
      if (response.ok || !RETRYABLE_STATUSES.has(response.status) || isLastAttempt) {
        return response;
      }
      lastError = new Error(`HTTP ${response.status}`);
    } catch (err) {
      lastError = err;
    }

    if (attempt < MAX_ATTEMPTS - 1) {
      await sleep(BASE_DELAY_MS * Math.pow(2, attempt) + Math.floor(Math.random() * 200));
    }
  }

  throw lastError ?? new Error('Request failed');
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** TikWM answers rate-limit hits with HTTP 200 + code -1 + "Free Api Limit". */
function isRateLimitMessage(msg: string | undefined): boolean {
  return !!msg && /limit/i.test(msg);
}

function humanizeTikwmStatus(status: number, kind: 'profile' | 'feed' | 'post'): string {
  if (status === 404) {
    return kind === 'profile' ? 'Profile not found.' : 'Post not found.';
  }
  if (status === 429) {
    return 'TikWM rate-limited us. Wait a minute and retry.';
  }
  if (RETRYABLE_STATUSES.has(status)) {
    return `TikWM gateway is currently unreachable (HTTP ${status}). Try again in a minute.`;
  }
  return `TikWM returned HTTP ${status}.`;
}
