// ──────────────────────────────────────────────
// TikTok Darkroom — Vercel API entry
// ──────────────────────────────────────────────
// Explicit /api serverless handler. Vercel zero-config src/index.ts
// does NOT win over public/ static + SPA rewrites — /api/* was getting
// index.html (405 on POST, HTML on GET).

import { createApp } from '../server/src/app.js';

export default createApp();
