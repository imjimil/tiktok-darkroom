// ──────────────────────────────────────────────
// TikTok Darkroom — Vercel Serverless Entry
// ──────────────────────────────────────────────
// Vercel routes /api/* here. The Express app mounts its
// own routes under /api as well, so paths line up 1:1.

import { createApp } from '../server/dist/app.js';

const app = createApp();
export default app;
