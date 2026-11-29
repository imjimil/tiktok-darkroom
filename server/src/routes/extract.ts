// ──────────────────────────────────────────────
// TikTok Darkroom — Extract Routes
// ──────────────────────────────────────────────

import { Router } from 'express';
import { extractFromTikWM } from '../services/tikwm.js';
import { tikwmLimiter } from '../middleware/rateLimiter.js';
import type { ExtractionResult, ExtractRequest, ExtractBatchRequest } from '../types/index.js';

const router = Router();

// URL validation regex — accepts both tiktok.com and tiktokv.com formats
const TIKTOK_URL_REGEX = /tiktok[v]?\.com\/.*(video|photo)\/(\d+)/i;

function isValidTikTokUrl(url: string): boolean {
  return TIKTOK_URL_REGEX.test(url);
}

/**
 * Extract slideshow data via TikWM. (A direct tiktok.com page fallback used to
 * live here, but TikTok now serves a bot-check stub with no post data, so it
 * only added a wasted request to every failure.)
 */
async function extractWithFallback(url: string): Promise<ExtractionResult> {
  const result = await extractFromTikWM(url);
  if (result.type === 'error') console.warn(`[extract] TikWM failed for ${url}: ${result.error}`);
  return result;
}

// ── POST /api/extract ────────────────────────
// Single URL extraction
router.post('/extract', async (req, res) => {
  const { url } = req.body as ExtractRequest;

  if (!url) {
    res.status(400).json({ success: false, error: 'Missing "url" field' });
    return;
  }

  if (!isValidTikTokUrl(url)) {
    res.status(400).json({ success: false, error: 'Invalid TikTok URL' });
    return;
  }

  try {
    const result = await tikwmLimiter.enqueue(() => extractWithFallback(url));
    res.json({ success: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Extraction failed';
    if (message === 'Rate limiter queue is full') {
      res.status(503).json({ success: false, error: 'Server is busy. Try again later.' });
    } else {
      res.status(500).json({ success: false, error: message });
    }
  }
});

// ── POST /api/extract-batch ──────────────────
// Batch extraction (max 10 URLs)
router.post('/extract-batch', async (req, res) => {
  const { urls } = req.body as ExtractBatchRequest;

  if (!urls || !Array.isArray(urls)) {
    res.status(400).json({ success: false, error: 'Missing "urls" array' });
    return;
  }

  if (urls.length > 10) {
    res.status(400).json({ success: false, error: 'Maximum 10 URLs per batch' });
    return;
  }

  const invalidUrls = urls.filter((u) => !isValidTikTokUrl(u));
  if (invalidUrls.length > 0) {
    res.status(400).json({
      success: false,
      error: `Invalid TikTok URLs: ${invalidUrls.join(', ')}`,
    });
    return;
  }

  try {
    const results = [];
    for (const url of urls) {
      try {
        const result = await tikwmLimiter.enqueue(() => extractWithFallback(url));
        results.push({ success: true, data: result });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Extraction failed';
        results.push({ success: false, error: message });
      }
    }
    res.json({ success: true, results });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Batch extraction failed';
    res.status(500).json({ success: false, error: message });
  }
});

export default router;
