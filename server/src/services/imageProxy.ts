// ──────────────────────────────────────────────
// TikTok Darkroom — Image Proxy Service
// ──────────────────────────────────────────────
// Proxies image downloads from TikTok's CDN back to the frontend, bypassing
// CORS and referrer restrictions. TikTok signs many image URLs and rejects
// requests that don't carry the expected browser-shaped headers; we try a
// progression of header sets so a single 403 doesn't kill the whole download.

import type { Request, Response } from 'express';

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

interface FetchAttempt {
  label: string;
  init: RequestInit;
}

const ATTEMPTS: FetchAttempt[] = [
  {
    label: 'tiktok-referer',
    init: {
      headers: {
        'User-Agent': USER_AGENT,
        'Referer': 'https://www.tiktok.com/',
        'Origin': 'https://www.tiktok.com',
        'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'sec-fetch-dest': 'image',
        'sec-fetch-mode': 'no-cors',
        'sec-fetch-site': 'cross-site',
      },
    },
  },
  {
    label: 'tikwm-referer',
    init: {
      headers: {
        'User-Agent': USER_AGENT,
        'Referer': 'https://www.tikwm.com/',
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
      },
    },
  },
  {
    label: 'no-referer',
    init: {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
      },
    },
  },
];

/**
 * Only TikTok / ByteDance image CDNs (and TikWM, which sometimes rehosts) may
 * be fetched. Without this the endpoint is an open proxy anyone could abuse.
 */
const ALLOWED_HOST = /(^|\.)(tiktokcdn(-[a-z0-9]+)?\.com|tiktokcdn\.[a-z.]+|ibyteimg\.com|byteimg\.com|muscdn\.com|tiktok\.com|tiktokv\.com|tikwm\.com)$/i;
const FETCH_TIMEOUT_MS = 20_000;

export function isAllowedImageHost(host: string): boolean {
  return ALLOWED_HOST.test(host);
}

export async function proxyImage(req: Request, res: Response): Promise<void> {
  const imageUrl = req.query.url as string;

  if (!imageUrl) {
    res.status(400).json({ error: 'Missing "url" query parameter' });
    return;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(imageUrl);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      res.status(400).json({ error: 'Invalid URL protocol' });
      return;
    }
    if (!isAllowedImageHost(parsedUrl.hostname)) {
      res.status(403).json({ error: 'Host not allowed' });
      return;
    }
  } catch {
    res.status(400).json({ error: 'Malformed URL' });
    return;
  }

  // Try each header strategy in order; if every attempt fails with a
  // recoverable status, return the last error to the client.
  let lastStatus = 0;
  let lastError: string | null = null;

  for (const attempt of ATTEMPTS) {
    try {
      const response = await fetch(imageUrl, { ...attempt.init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (response.ok) {
        const contentType = response.headers.get('content-type') || 'image/jpeg';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        const buffer = Buffer.from(await response.arrayBuffer());
        res.send(buffer);
        return;
      }
      lastStatus = response.status;
      lastError = `CDN HTTP ${response.status} (attempt: ${attempt.label})`;
      // Stop early on hard client errors that won't change with new headers.
      if (response.status === 404 || response.status === 410) break;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error';
    }
  }

  console.warn(
    `[proxy] All ${ATTEMPTS.length} attempts failed for ${parsedUrl.host}${parsedUrl.pathname}: ${lastError}`,
  );
  res.status(lastStatus || 502).json({
    error: lastError ?? 'Proxy error',
  });
}
