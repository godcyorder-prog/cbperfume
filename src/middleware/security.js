const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { forbidden } = require('../lib/errors');

// Content Security Policy: only our own scripts, plus Razorpay's checkout.
const helmetMw = helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", 'https://checkout.razorpay.com'],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:', 'blob:', 'https://*.razorpay.com'],
      'font-src': ["'self'", 'data:'],
      'connect-src': ["'self'", 'https://*.razorpay.com'],
      'frame-src': ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
      'form-action': ["'self'"],
      'frame-ancestors': ["'none'"],
      'object-src': ["'none'"],
      'upgrade-insecure-requests': config.isProd ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
});

/**
 * CSRF defence for cookie-authenticated APIs: state-changing requests must come
 * from our own pages (same Origin) and carry a custom header, which other sites
 * cannot send cross-origin without a CORS preflight we never allow.
 */
function csrfGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path === '/api/payments/webhook') return next(); // verified by HMAC signature instead
  if (req.get('X-Requested-With') !== 'cb-fetch') return next(forbidden('Blocked request.'));
  const origin = req.get('Origin');
  if (origin) {
    const host = req.get('Host');
    let ok = false;
    try {
      const u = new URL(origin);
      ok = u.host === host || origin === new URL(config.siteUrl).origin || origin === new URL(config.adminUrl).origin;
    } catch {
      ok = false;
    }
    if (!ok) return next(forbidden('Blocked cross-site request.'));
  }
  next();
}

const make = (windowMin, max, message) =>
  rateLimit({ windowMs: windowMin * 60 * 1000, limit: max, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: message } });

const limiters = {
  api: make(1, 300, 'Too many requests. Please slow down.'),
  auth: make(15, 20, 'Too many login attempts. Try again in 15 minutes.'),
  forgot: make(15, 5, 'Too many reset requests. Try again in 15 minutes.'),
  reset: make(15, 10, 'Too many attempts. Try again in 15 minutes.'),
  forms: make(60, 20, 'Too many submissions. Please try again later.'),
  checkout: make(10, 30, 'Too many checkout attempts. Please wait a few minutes.'),
};

module.exports = { helmetMw, csrfGuard, limiters };
