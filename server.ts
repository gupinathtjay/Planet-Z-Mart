import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { authRouter } from './server/routes/auth';
import { productsRouter } from './server/routes/products';
import { ordersRouter } from './server/routes/orders';
import { adminRouter } from './server/routes/admin';
import { storeRouter } from './server/routes/store';
import { db } from './server/database/db';

async function startServer() {
  const app = express();
  const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT) || 3000;

  // Support reverse-proxy headers (Cloud Run, Nginx) for express-rate-limit and protocol detection
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Ensure DB initializes immediately on startup
  db.read();

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '4mb' }));

  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsDir), (_req, res) => {
    res.status(404).end();
  });

  app.get('/robots.txt', (_req, res) => {
    res
      .type('text/plain')
      .send('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n');
  });

  const escapeXml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  app.get('/sitemap.xml', (req, res) => {
    const rawHost = String(req.get('host') || 'localhost:3000');
    const safeHost = /^[a-zA-Z0-9.:-]+$/.test(rawHost) ? rawHost : 'localhost:3000';
    const configuredUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
    const safeBaseUrl =
      configuredUrl && /^https?:\/\//i.test(configuredUrl)
        ? configuredUrl
        : `${req.protocol === 'https' ? 'https' : 'http'}://${safeHost}`;
    const snapshot = db.read();
    const staticPaths = [
      '/',
      '/shop',
      '/about',
      '/contact',
      '/track-order',
      '/policies/privacy',
      '/policies/terms',
      '/policies/returns',
    ];
    const categoryPaths = snapshot.categories.map(
      (c) => `/shop?category=${encodeURIComponent(c.slug)}`
    );
    const productPaths = snapshot.products
      .filter((p) => p.isAvailable)
      .map((p) => `/product/${encodeURIComponent(p.slug)}`);

    const urls = [...staticPaths, ...categoryPaths, ...productPaths]
      .map((p) => `  <url><loc>${escapeXml(`${safeBaseUrl}${p}`)}</loc></url>`)
      .join('\n');

    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`
      );
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', brand: 'Planet Z Mart' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/store', storeRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: Error & { type?: string; status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    if (err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
      error: 'An unexpected server error occurred.',
    });
  });

  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Planet Z Mart server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Planet Z Mart server:', err);
  process.exit(1);
});
