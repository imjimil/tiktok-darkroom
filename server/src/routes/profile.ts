// ──────────────────────────────────────────────
// TikTok Darkroom — Creator Profile Routes
// ──────────────────────────────────────────────
// Backs the "Creator Lookup" mode in the client: resolve a public TikTok
// handle and paginate their post feed, surfacing slideshow candidates.

import { Router } from 'express';
import { fetchUserInfo, fetchUserPostsPage } from '../services/tikwm.js';
import { tikwmLimiter } from '../middleware/rateLimiter.js';

const router = Router();

const HANDLE_REGEX = /^[a-z0-9._]{2,24}$/;

function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

function isValidHandle(handle: string): boolean {
  return HANDLE_REGEX.test(handle);
}

router.get('/profile/:handle/info', async (req, res) => {
  const handle = normalizeHandle(req.params.handle || '');
  if (!isValidHandle(handle)) {
    res.status(400).json({ success: false, error: 'Invalid TikTok handle' });
    return;
  }

  try {
    const profile = await tikwmLimiter.enqueue(() => fetchUserInfo(handle));
    res.json({ success: true, data: profile });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Profile lookup failed';
    if (message === 'Rate limiter queue is full') {
      res.status(503).json({ success: false, error: 'Server is busy. Try again later.' });
    } else {
      res.status(404).json({ success: false, error: message });
    }
  }
});

router.get('/profile/:handle/posts', async (req, res) => {
  const handle = normalizeHandle(req.params.handle || '');
  if (!isValidHandle(handle)) {
    res.status(400).json({ success: false, error: 'Invalid TikTok handle' });
    return;
  }

  const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : null;
  const limitParam = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 35;
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 35) : 35;

  try {
    const page = await tikwmLimiter.enqueue(() => fetchUserPostsPage(handle, cursor, limit));
    res.json({ success: true, data: page });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Feed lookup failed';
    if (message === 'Rate limiter queue is full') {
      res.status(503).json({ success: false, error: 'Server is busy. Try again later.' });
    } else {
      res.status(502).json({ success: false, error: message });
    }
  }
});

export default router;
