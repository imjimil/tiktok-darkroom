// ──────────────────────────────────────────────
// TikTok Darkroom — Express App (shared entry)
// ──────────────────────────────────────────────
// Used by the local dev server (index.ts) and the Vercel
// serverless handler (api/index.ts).

import express from 'express';
import cors from 'cors';
import extractRoutes from './routes/extract.js';
import proxyRoutes from './routes/proxy.js';
import profileRoutes from './routes/profile.js';

function allowedOrigins(): string[] {
  const origins = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);

  for (const envVar of ['VERCEL_URL', 'VERCEL_BRANCH_URL'] as const) {
    const host = process.env[envVar];
    if (host) origins.add(`https://${host}`);
  }

  if (process.env.CLIENT_URL) origins.add(process.env.CLIENT_URL);

  return [...origins];
}

export function createApp() {
  const app = express();
  const origins = allowedOrigins();

  app.use(cors({
    origin(origin, callback) {
      // Same-origin requests (production on Vercel) send no Origin header.
      if (!origin) {
        callback(null, true);
        return;
      }
      if (origins.includes(origin) || origin.endsWith('.vercel.app')) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    methods: ['GET', 'POST'],
  }));

  app.use(express.json({ limit: '1mb' }));

  app.use('/api', extractRoutes);
  app.use('/api', proxyRoutes);
  app.use('/api', profileRoutes);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'tiktok-darkroom-server',
      timestamp: new Date().toISOString(),
    });
  });

  // Vercel requires explicit error handling — unhandled errors can leave
  // the serverless function in a bad state.
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[express] unhandled error:', err);
    if (res.headersSent) return;
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ success: false, error: message });
  });

  return app;
}

export default createApp();
