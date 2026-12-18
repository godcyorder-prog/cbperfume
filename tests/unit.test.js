// Runs without a database.
process.env.NODE_ENV = 'test';
process.env.RAZORPAY_KEY_SECRET = 'test_key_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret';

const crypto = require('crypto');
const request = require('supertest');
const { priceCart } = require('../src/lib/pricing');
const { verifyPaymentSignature, verifyWebhookSignature } = require('../src/lib/razorpay');
const { sniffImage } = require('../src/lib/media');
const { schemas } = require('../src/middleware/validate');
const { createApp, safeJson } = require('../src/app');

const shop = { freeShippingThreshold: 500, shippingFee: 49, maxQtyPerItem: 10 };
const prod = (slug, stock, price = 1899) => ({ _id: slug + '_id', slug, name: slug, isActive: true, images: ['/media/x'], variants: [{ _id: slug + '_v', size: '100 ml', price, stock }] });

describe('pricing', () => {
  const map = new Map([['moonlit', prod('moonlit', 5)], ['haze', prod('haze', 1)], ['mini', prod('mini', 9, 300)]]);

  test('uses database prices, merges duplicate lines, free shipping over threshold', () => {
    const q = priceCart([{ slug: 'moonlit', size: '100 ml', qty: 1 }, { slug: 'moonlit', size: '100 ml', qty: 2 }], map, shop);
    expect(q.items).toHaveLength(1);
    expect(q.items[0].qty).toBe(3);
    expect(q.subtotal).toBe(5697);
    expect(q.shipping).toBe(0);
    expect(q.total).toBe(5697);
  });

  test('charges shipping below the threshold', () => {
    const q = priceCart([{ slug: 'mini', size: '100 ml', qty: 1 }], map, shop);
    expect(q.shipping).toBe(49);
    expect(q.total).toBe(349);
  });

  test('rejects more than available stock, unknown products and sizes', () => {
    expect(() => priceCart([{ slug: 'haze', size: '100 ml', qty: 2 }], map, shop)).toThrow(/no longer available/);
    try {
      priceCart([{ slug: 'nope', size: '100 ml', qty: 1 }, { slug: 'moonlit', size: '50 ml', qty: 1 }], map, shop);
    } catch (e) {
      expect(e.status).toBe(409);
      expect(e.details.map((d) => d.reason)).toEqual(['unavailable', 'size_unavailable']);
    }
  });

  test('rejects an empty bag and quantities over the limit', () => {
    expect(() => priceCart([], map, shop)).toThrow(/empty/);
    expect(() => priceCart([{ slug: 'moonlit', size: '100 ml', qty: 11 }], map, shop)).toThrow(/up to 10/);
  });
});

describe('razorpay signatures', () => {
  test('accepts a correct checkout signature and rejects tampering', () => {
    const sig = crypto.createHmac('sha256', 'test_key_secret').update('order_1|pay_1').digest('hex');
    expect(verifyPaymentSignature({ orderId: 'order_1', paymentId: 'pay_1', signature: sig })).toBe(true);
    expect(verifyPaymentSignature({ orderId: 'order_1', paymentId: 'pay_2', signature: sig })).toBe(false);
    expect(verifyPaymentSignature({ orderId: 'order_1', paymentId: 'pay_1', signature: 'abc' })).toBe(false);
  });
  test('verifies webhook bodies', () => {
    const body = Buffer.from('{"event":"payment.captured"}');
    const sig = crypto.createHmac('sha256', 'test_webhook_secret').update(body).digest('hex');
    expect(verifyWebhookSignature(body, sig)).toBe(true);
    expect(verifyWebhookSignature(Buffer.from('{"event":"x"}'), sig)).toBe(false);
  });
});

describe('uploads', () => {
  test('recognises real images by their bytes, not their name', () => {
    expect(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('image/jpeg');
    expect(sniffImage(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]))).toBe('image/webp');
    expect(sniffImage(Buffer.from('<svg onload=alert(1)>....'))).toBeNull();
  });
});

describe('validation', () => {
  test('Indian phone numbers and PIN codes', () => {
    const base = { name: 'Asha', line1: 'Hilite Business Park', city: 'Kozhikode', state: 'Kerala' };
    expect(schemas.checkout.safeParse({ items: [{ slug: 'a', size: '100 ml', qty: 1 }], address: { ...base, phone: '9876543210', pincode: '673014' } }).success).toBe(true);
    expect(schemas.checkout.safeParse({ items: [{ slug: 'a', size: '100 ml', qty: 1 }], address: { ...base, phone: '12345', pincode: '673014' } }).success).toBe(false);
    expect(schemas.checkout.safeParse({ items: [{ slug: 'a', size: '100 ml', qty: 1 }], address: { ...base, phone: '9876543210', pincode: '07301' } }).success).toBe(false);
  });
  test('password rules', () => {
    expect(schemas.register.safeParse({ name: 'Asha', email: 'a@b.in', password: 'short1' }).success).toBe(false);
    expect(schemas.register.safeParse({ name: 'Asha', email: 'a@b.in', password: 'longenough' }).success).toBe(false);
    expect(schemas.register.safeParse({ name: 'Asha', email: 'a@b.in', password: 'longenough1' }).success).toBe(true);
  });
  test('reset and change-email inputs', () => {
    expect(schemas.reset.safeParse({ token: 'a'.repeat(64), password: 'perfume123' }).success).toBe(true);
    expect(schemas.reset.safeParse({ token: 'not-a-token', password: 'perfume123' }).success).toBe(false);
    expect(schemas.reset.safeParse({ token: 'a'.repeat(64), password: 'weak' }).success).toBe(false);
    expect(schemas.forgot.safeParse({ email: 'A@B.in' }).data).toEqual({ email: 'a@b.in' });
    expect(schemas.changeEmail.safeParse({ email: 'new@b.in' }).success).toBe(false);
  });
  test('product data cannot be injected into the page', () => {
    expect(safeJson({ n: '</script><script>alert(1)</script>' })).not.toMatch(/<\/script>/i);
  });
});

describe('HTTP security (no database needed)', () => {
  const app = createApp();

  test('health check and security headers', async () => {
    const r = await request(app).get('/healthz');
    expect(r.status).toBe(200);
    expect(r.headers['content-security-policy']).toMatch(/script-src 'self' https:\/\/checkout\.razorpay\.com/);
    expect(r.headers['x-powered-by']).toBeUndefined();
  });

  test('blocks state-changing requests without the site header (CSRF)', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: 'a@b.in', password: 'x' });
    expect(r.status).toBe(403);
  });

  test('blocks cross-site origins', async () => {
    const r = await request(app).post('/api/contact').set('X-Requested-With', 'cb-fetch').set('Origin', 'https://evil.example').send({ name: 'A', email: 'a@b.in', message: 'Hello there' });
    expect(r.status).toBe(403);
  });

  test('validates input before touching the database', async () => {
    const r = await request(app).post('/api/auth/register').set('X-Requested-With', 'cb-fetch').send({ name: 'A', email: 'bad', password: '1' });
    expect(r.status).toBe(400);
    expect(r.body.error).toBeTruthy();
  });

  test('admin and account APIs require login', async () => {
    expect((await request(app).get('/api/admin/stats')).status).toBe(401);
    expect((await request(app).get('/api/me/orders')).status).toBe(401);
    expect((await request(app).post('/api/me/email').set('X-Requested-With', 'cb-fetch').send({ email: 'a@b.in', password: 'x' })).status).toBe(401);
    expect((await request(app).post('/api/auth/reset').set('X-Requested-With', 'cb-fetch').send({ token: 'nope', password: 'perfume123' })).status).toBe(400);
    const r = await request(app).post('/api/orders').set('X-Requested-With', 'cb-fetch').send({});
    expect(r.status).toBe(401);
  });

  test('webhook rejects a forged signature', async () => {
    const r = await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('X-Razorpay-Signature', 'forged').send('{"event":"payment.captured"}');
    expect(r.status).toBe(400);
  });

  test('serves static assets; the admin panel lives in admin-frontend', async () => {
    expect((await request(app).get('/admin/')).status).toBe(404);
    expect((await request(app).get('/js/store.js')).status).toBe(200);
    expect((await request(app).get('/api/nope')).status).toBe(404);
  });
});
