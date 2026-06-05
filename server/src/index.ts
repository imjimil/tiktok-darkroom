// ──────────────────────────────────────────────
// TikTok Darkroom — Express Server Entry
// ──────────────────────────────────────────────

import express from 'express';
import cors from 'cors';
import extractRoutes from './routes/extract.js';
import proxyRoutes from './routes/proxy.js';
import profileRoutes from './routes/profile.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ────────────────────────────────
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  methods: ['GET', 'POST'],
}));

app.use(express.json({ limit: '1mb' }));

// ── Routes ───────────────────────────────────
app.use('/api', extractRoutes);
app.use('/api', proxyRoutes);
app.use('/api', profileRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'tiktok-darkroom-server',
    timestamp: new Date().toISOString(),
  });
});

// ── Start ────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════╗');
  console.log('  ║       TikTok Darkroom — Server       ║');
  console.log(`  ║       http://localhost:${PORT}          ║`);
  console.log('  ╚══════════════════════════════════════╝');
  console.log('');
});

export default app;
