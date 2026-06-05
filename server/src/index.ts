// ──────────────────────────────────────────────
// TikTok Darkroom — Local Dev Server
// ──────────────────────────────────────────────

import { createApp } from './app.js';

const PORT = process.env.PORT || 3001;
const app = createApp();

app.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════╗');
  console.log('  ║       TikTok Darkroom — Server       ║');
  console.log(`  ║       http://localhost:${PORT}          ║`);
  console.log('  ╚══════════════════════════════════════╝');
  console.log('');
});
