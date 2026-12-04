import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createApiRouter } from './server/routes.ts';
import { getDb, getStorageMode } from './server/db.ts';
import { isUsingEphemeralKey } from './server/crypto.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  // Initialize SQLite schema & encryption subsystem on boot
  getDb();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Clinical privacy & security headers (mirrors original NoStoreMiddleware)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    if (req.path.startsWith('/api/') || req.path === '/') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
    }

    if (IS_PROD || process.env.SESSION_SCRIBE_DENY_IFRAME === 'true') {
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'"
      );
    }
    next();
  });

  // Backwards-compatible health endpoint for Docker healthcheck
  app.get('/health/', (_req, res) => {
    res.type('text/plain').send('ok');
  });

  // Mount authenticated API
  app.use('/api', createApiRouter());

  // Never serve HTML for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `SessionScribe listening on http://0.0.0.0:${PORT} (storage: ${getStorageMode()}${
        isUsingEphemeralKey() ? ', ephemeral preview key' : ', configured key'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start SessionScribe server:', err);
  process.exit(1);
});
