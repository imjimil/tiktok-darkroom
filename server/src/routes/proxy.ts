// ──────────────────────────────────────────────
// TikTok Darkroom — Image Proxy Route
// ──────────────────────────────────────────────

import { Router } from 'express';
import { proxyImage } from '../services/imageProxy.js';

const router = Router();

// GET /api/proxy-image?url=<encoded_cdn_url>
router.get('/proxy-image', proxyImage);

export default router;
