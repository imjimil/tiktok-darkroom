// ──────────────────────────────────────────────
// TikTok Darkroom — Image Proxy Service
// ──────────────────────────────────────────────
// Proxies image downloads from TikTok's CDN back to
// the frontend, bypassing CORS and referrer restrictions.

import type { Request, Response } from 'express';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export async function proxyImage(req: Request, res: Response): Promise<void> {
  const imageUrl = req.query.url as string;

  if (!imageUrl) {
    res.status(400).json({ error: 'Missing "url" query parameter' });
    return;
  }

  try {
    // Validate it looks like an image URL (basic check)
    const parsed = new URL(imageUrl);
    if (!parsed.protocol.startsWith('http')) {
      res.status(400).json({ error: 'Invalid URL protocol' });
      return;
    }

    const response = await fetch(imageUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        'Referer': 'https://www.tiktok.com/',
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });

    if (!response.ok) {
      res.status(response.status).json({
        error: `CDN returned HTTP ${response.status}`,
      });
      return;
    }

    // Forward content type
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache 24h
    res.setHeader('Access-Control-Allow-Origin', '*');

    // Stream the buffer
    const buffer = Buffer.from(await response.arrayBuffer());
    res.send(buffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Proxy error';
    console.error(`[proxy] Failed to fetch image: ${message}`);
    res.status(502).json({ error: message });
  }
}
