// Central configuration. Every value comes from environment variables (see .env.example).
require('dotenv').config();

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';

function required(name, fallbackForDev) {
  const v = process.env[name];
  if (v) return v;
  if (!isProd && fallbackForDev !== undefined) return fallbackForDev;
  throw new Error(`Missing required environment variable: ${name}`);
}

const config = {
  env,
  isProd,
  port: Number(process.env.PORT || 3000),
  mongoUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/cbperfume'),
  jwtSecret: required('JWT_SECRET', 'dev-only-secret-change-me-dev-only-secret'),
  jwtExpiresDays: Number(process.env.JWT_EXPIRES_DAYS || 7),
  // Public site URL, used for CORS and cookie settings.
  siteUrl: process.env.SITE_URL || `http://localhost:${process.env.PORT || 3000}`,
  // Address of the separate admin panel (admin-frontend), used in password reset links
  // and allowed to send requests. On Render: https://YOUR-ADMIN.onrender.com
  adminUrl: (process.env.ADMIN_URL || 'http://localhost:4000').replace(/\/$/, ''),
  // Set to "true" when the app runs behind a proxy/load balancer (Render, Railway, Nginx).
  trustProxy: process.env.TRUST_PROXY === 'true',
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  shop: {
    currency: 'INR',
    // CB's published policy: free shipping for orders over ₹500.
    freeShippingThreshold: Number(process.env.FREE_SHIPPING_THRESHOLD || 500),
    // Fee for orders below the threshold. Confirm the real amount with CB before going live.
    shippingFee: Number(process.env.SHIPPING_FEE || 49),
    maxQtyPerItem: Number(process.env.MAX_QTY_PER_ITEM || 10),
    // Unpaid orders older than this are cancelled automatically (minutes).
    pendingOrderTtlMinutes: Number(process.env.PENDING_ORDER_TTL_MINUTES || 30),
  },
  // Outgoing email (password reset links). Any SMTP provider works:
  // Gmail with an App Password, Brevo, Zoho, SendGrid, Amazon SES, etc.
  // If SMTP_HOST is empty in development, reset links are printed in the server console instead.
  mail: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true', // true for port 465
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'CB Perfume <no-reply@localhost>',
  },
  resetTokenMinutes: Number(process.env.RESET_TOKEN_MINUTES || 30),
  uploads: {
    maxBytes: Number(process.env.MAX_UPLOAD_MB || 5) * 1024 * 1024,
  },
};

if (isProd && config.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.');
}

module.exports = config;
