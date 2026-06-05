// ──────────────────────────────────────────────
// TikTok Darkroom — Vercel Express entry
// ──────────────────────────────────────────────
// Vercel zero-config: export the Express app from src/index.ts.
// Do NOT use the legacy api/ folder — it fails to bundle the
// monorepo server dist at runtime (FUNCTION_INVOCATION_FAILED).

import { createApp } from '../server/src/app.js';

export default createApp();
