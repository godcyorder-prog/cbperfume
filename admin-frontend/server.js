// CB Perfume admin frontend: serves the admin pages on their own address and
// forwards API calls, product photos and images to the backend.
// Because the browser only ever talks to this server, the login cookie works
// without cross-site cookie or CORS settings.
require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const { createProxyMiddleware } = require('http-proxy-middleware');

const PORT = Number(process.env.PORT || 4000);
const API_URL = (process.env.API_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');
const STORE_URL = (process.env.STORE_URL || API_URL).replace(/\/$/, '');
const isProd = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'blob:'],
        'connect-src': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
        'object-src': ["'none'"],
        'upgrade-insecure-requests': isProd ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);
// Admin pages should never appear in search engines.
app.use((_req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});

app.get('/healthz', (_req, res) => res.json({ ok: true }));
app.get('/store', (_req, res) => res.redirect(STORE_URL + '/'));

// Backend: API, uploaded product photos (/media) and site images (/img, e.g. the logo).
app.use(
  createProxyMiddleware({
    target: API_URL,
    changeOrigin: true,
    xfwd: true,
    pathFilter: ['/api', '/media', '/img'],
    proxyTimeout: 60000,
    on: {
      error: (err, _req, res) => {
        console.error('[proxy]', err.message);
        if (res.headersSent || typeof res.status !== 'function') return;
        res.status(502).json({ error: 'The store server is not reachable. Is the backend running?' });
      },
    },
  })
);

app.use(compression());
app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html', maxAge: isProd ? '1h' : 0 }));

app.listen(PORT, () => console.log(`[admin] CB Perfume admin on http://localhost:${PORT}  (backend: ${API_URL})`));
