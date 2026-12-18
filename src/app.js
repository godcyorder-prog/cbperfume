const path = require('path');
const fs = require('fs');
const express = require('express');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const config = require('./config');
const { helmetMw, csrfGuard, limiters } = require('./middleware/security');
const { loadUser } = require('./middleware/auth');
const { notFoundApi, errorHandler } = require('./middleware/errors');
const { streamImage } = require('./lib/media');
const { ah } = require('./lib/errors');
const authRoutes = require('./routes/auth');
const shop = require('./routes/shop');
const formRoutes = require('./routes/forms');
const reviewRoutes = require('./routes/reviews');
const Review = require('./models/Review');
const adminRoutes = require('./routes/admin');

const PUBLIC = path.join(__dirname, '..', 'public');

// Turn a DB product into the shape the storefront script expects.
function toStorefront(p, rating) {
  const v = p.variants[0];
  return {
    id: p._id.toString(),
    slug: p.slug,
    n: p.name,
    f: p.family,
    img: p.images[0] || '',
    imgs: p.images,
    notes: p.notes,
    d: p.description,
    isNew: p.isLatest,
    reviews: p.reviewCount,
    rating: rating || 5, // average of customer reviews; 5 until the first review arrives
    p: v ? v.price : 0,
    o: v && v.mrp ? v.mrp : null,
    variants: p.variants.map((x) => ({ size: x.size, price: x.price, mrp: x.mrp || null, inStock: x.stock > 0, low: x.stock > 0 && x.stock <= 5 ? x.stock : null })),
  };
}

// Average star rating per product, from customers' reviews.
async function ratings() {
  const rows = await Review.aggregate([{ $group: { _id: '$product', avg: { $avg: '$rating' } } }]);
  return new Map(rows.map((x) => [String(x._id), Math.round(x.avg * 10) / 10]));
}

// JSON inside <script type="application/json"> must not be able to close the tag.
const safeJson = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

async function storefrontProducts() {
  const [list, rate] = await Promise.all([shop.activeProducts(), ratings()]);
  return list.map((p) => toStorefront(p, rate.get(p._id.toString())));
}

function createApp() {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmetMw);
  app.use(compression());
  if (config.env !== 'test') app.use(morgan(config.isProd ? 'combined' : 'dev'));

  // Webhook first: it needs the raw body.
  app.use('/api', shop.webhook);

  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());
  app.use(csrfGuard);
  app.use(loadUser);

  app.get('/healthz', (_req, res) => res.json({ ok: true }));

  app.use('/api', limiters.api);
  app.use('/api', authRoutes);
  app.use('/api', shop.router);
  app.use('/api', formRoutes);
  app.use('/api', reviewRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', notFoundApi);

  app.get('/media/:id', ah((req, res) => streamImage(req.params.id, res)));

  // Storefront: inject live products into the page so it renders without an extra request.
  const indexPath = path.join(PUBLIC, 'index.html');
  app.get(
    ['/', '/index.html'],
    ah(async (_req, res) => {
      const html = fs.readFileSync(indexPath, 'utf8');
      const products = await storefrontProducts();
      res.set('Cache-Control', 'no-cache');
      res.type('html').send(html.replace('<!--PRODUCTS_DATA-->', `<script id="products-data" type="application/json">${safeJson(products)}</script>`));
    })
  );

  // Perfume Studio: build your own fragrance. Products are included so it can suggest the closest CB perfume.
  const createPath = path.join(PUBLIC, 'create.html');
  app.get(
    '/create',
    ah(async (_req, res) => {
      const html = fs.readFileSync(createPath, 'utf8');
      const products = await storefrontProducts();
      res.set('Cache-Control', 'no-cache');
      res.type('html').send(html.replace('<!--PRODUCTS_DATA-->', `<script id="products-data" type="application/json">${safeJson(products)}</script>`));
    })
  );

  // One page per perfume: /perfume/<slug>. Unknown or hidden perfumes go back to the shop.
  const perfumePath = path.join(PUBLIC, 'perfume.html');
  const escHtml = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  app.get(
    '/perfume/:slug',
    ah(async (req, res) => {
      const products = await storefrontProducts();
      const p = products.find((x) => x.slug === String(req.params.slug).toLowerCase());
      if (!p) return res.redirect(302, '/#shop');
      const html = fs.readFileSync(perfumePath, 'utf8');
      res.set('Cache-Control', 'no-cache');
      res
        .type('html')
        .send(
          html
            .replace(/{{TITLE}}/g, escHtml(`${p.n} · ${p.f} perfume | CB Perfume`))
            .replace(/{{DESC}}/g, escHtml(p.d || `${p.n}, a ${p.f.toLowerCase()} character perfume by CB Perfume.`))
            .replace('<!--PRODUCTS_DATA-->', `<script id="products-data" type="application/json">${safeJson(products)}</script><script id="product-slug" type="application/json">${safeJson(p.slug)}</script>`)
        );
    })
  );

  app.use(express.static(PUBLIC, { index: false, maxAge: config.isProd ? '7d' : 0 }));

  app.use(errorHandler);
  return app;
}

module.exports = { createApp, toStorefront, safeJson };
