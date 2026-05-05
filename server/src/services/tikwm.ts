// ──────────────────────────────────────────────
// TikTok Darkroom — TikWM API Client (Primary)
// ──────────────────────────────────────────────
// This is the SnapTik-style approach: call TikWM's free API
// which handles all TikTok bot-detection and CDN resolution.
// For slideshows, the response includes an `images` array
// with direct, watermark-free CDN URLs.

import type { ExtractionResult } from '../types/index.js';

const TIKWM_API = 'https://tikwm.com/api/';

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
    const response = await fetch(TIKWM_API, {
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
        error: `TikWM returned HTTP ${response.status}`,
      };
    }

    const json = (await response.json()) as TikWMResponse;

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
