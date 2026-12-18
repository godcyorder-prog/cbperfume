// End-to-end store flow against a real MongoDB.
// Runs only when TEST_MONGODB_URI is set (use a throwaway database: it is wiped):
//   TEST_MONGODB_URI="mongodb://127.0.0.1:27017/cbperfume_test" npm test
process.env.NODE_ENV = 'test';
process.env.RAZORPAY_KEY_ID = 'rzp_test_dummy';
process.env.RAZORPAY_KEY_SECRET = 'test_key_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret';

const crypto = require('crypto');
const request = require('supertest');
const URI = process.env.TEST_MONGODB_URI;
const d = URI ? describe : describe.skip;

d('store flow (MongoDB)', () => {
  const { connectDB, disconnectDB, mongoose } = require('../src/db');
  const { createApp } = require('../src/app');
  const { setClient } = require('../src/lib/razorpay');
  const { expirePendingOrders } = require('../src/lib/orders');
  const Product = require('../src/models/Product');
  const User = require('../src/models/User');
  const Order = require('../src/models/Order');
  let app;
  let rpSeq = 0;
  const H = { 'X-Requested-With': 'cb-fetch' };
  const sign = (oid, pid) => crypto.createHmac('sha256', 'test_key_secret').update(`${oid}|${pid}`).digest('hex');
  const address = { name: 'Asha Menon', phone: '9876543210', line1: 'Hilite Business Park, Tower 2', city: 'Kozhikode', state: 'Kerala', pincode: '673014' };

  beforeAll(async () => {
    await connectDB(URI);
    await mongoose.connection.db.dropDatabase();
    setClient({ orders: { create: async ({ amount, currency }) => ({ id: `order_test_${++rpSeq}`, amount, currency }) } });
    app = createApp();
    await Product.create({ slug: 'moonlit', name: 'Moonlit', family: 'Floral', notes: ['Bergamot'], images: [], variants: [{ size: '100 ml', price: 1899, mrp: 2400, stock: 3 }] });
    await Product.create({ slug: 'haze', name: 'Haze', family: 'Fresh', notes: ['Lavender'], images: [], variants: [{ size: '100 ml', price: 1899, stock: 1 }] });
  });
  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  const agentFor = async (email) => {
    const a = request.agent(app);
    const r = await a.post('/api/auth/register').set(H).send({ name: 'Asha Menon', email, password: 'perfume123' });
    expect(r.status).toBe(201);
    return a;
  };

  test('storefront renders live products into the page', async () => {
    const r = await request(app).get('/');
    expect(r.status).toBe(200);
    expect(r.text).toMatch(/id="products-data"/);
    expect(r.text).toMatch(/"slug":"moonlit"/);
  });

  test('register, duplicate email, login, wrong password', async () => {
    await agentFor('asha@example.in');
    expect((await request(app).post('/api/auth/register').set(H).send({ name: 'X', email: 'asha@example.in', password: 'perfume123' })).status).toBe(409);
    expect((await request(app).post('/api/auth/login').set(H).send({ email: 'asha@example.in', password: 'wrong-pass1' })).status).toBe(401);
    const ok = await request(app).post('/api/auth/login').set(H).send({ email: 'asha@example.in', password: 'perfume123' });
    expect(ok.status).toBe(200);
    expect(ok.headers['set-cookie'][0]).toMatch(/HttpOnly/);
  });

  test('admin forgot password: admins only, same reply for everyone, one-time expiring link, old sessions end', async () => {
    const { captureMail } = require('../src/lib/mailer');
    const outbox = [];
    captureMail(outbox);
    const old = await agentFor('boss@example.in');
    await User.updateOne({ email: 'boss@example.in' }, { role: 'admin' });
    await agentFor('shopper@example.in');

    const unknown = await request(app).post('/api/auth/forgot').set(H).send({ email: 'nobody@example.in' });
    const customer = await request(app).post('/api/auth/forgot').set(H).send({ email: 'shopper@example.in' });
    const admin = await request(app).post('/api/auth/forgot').set(H).send({ email: 'boss@example.in' });
    expect(unknown.status).toBe(200);
    expect(customer.body).toEqual(unknown.body);
    expect(admin.body).toEqual(unknown.body);
    await new Promise((r) => setTimeout(r, 50));
    expect(outbox).toHaveLength(1); // customers get nothing
    expect(outbox[0].to).toBe('boss@example.in');
    expect(outbox[0].text).toMatch(/\/admin\/#reset=/);
    const token = /#reset=([a-f0-9]{64})/.exec(outbox[0].text)[1];
    const stored = await User.findOne({ email: 'boss@example.in' }).select('+resetTokenHash');
    expect(stored.resetTokenHash).not.toBe(token); // only a hash is stored

    expect((await request(app).post('/api/auth/reset').set(H).send({ token, password: 'weak' })).status).toBe(400);
    const ok = await request(app).post('/api/auth/reset').set(H).send({ token, password: 'newperfume9' });
    expect(ok.status).toBe(200);
    expect(ok.headers['set-cookie'][0]).toMatch(/cb_session=/);
    expect((await request(app).post('/api/auth/reset').set(H).send({ token, password: 'another99x' })).status).toBe(400); // single use
    expect((await old.get('/api/me')).body.user).toBeNull(); // other sessions signed out
    expect((await request(app).post('/api/auth/login').set(H).send({ email: 'boss@example.in', password: 'newperfume9' })).status).toBe(200);

    await request(app).post('/api/auth/forgot').set(H).send({ email: 'boss@example.in' });
    await new Promise((r) => setTimeout(r, 50));
    const t2 = /#reset=([a-f0-9]{64})/.exec(outbox[1].text)[1];
    await User.updateOne({ email: 'boss@example.in' }, { resetTokenExpires: new Date(Date.now() - 1000) });
    expect((await request(app).post('/api/auth/reset').set(H).send({ token: t2, password: 'newperfume10' })).status).toBe(400); // expired
    await User.updateOne({ email: 'boss@example.in' }, { role: 'customer' });
    captureMail(null);
  });

  test('change email needs the password and a free address', async () => {
    const a = await agentFor('mover@example.in');
    await agentFor('taken@example.in');
    expect((await a.post('/api/me/email').set(H).send({ email: 'moved@example.in', password: 'wrong-pass1' })).status).toBe(400);
    expect((await a.post('/api/me/email').set(H).send({ email: 'taken@example.in', password: 'perfume123' })).status).toBe(409);
    const ok = await a.post('/api/me/email').set(H).send({ email: 'Moved@Example.in', password: 'perfume123' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe('moved@example.in');
    expect((await request(app).post('/api/auth/login').set(H).send({ email: 'moved@example.in', password: 'perfume123' })).status).toBe(200);
  });

  test('checkout, verified payment deducts stock exactly once', async () => {
    const a = await agentFor('buyer@example.in');
    const quote = await a.post('/api/cart/quote').set(H).send({ items: [{ slug: 'moonlit', size: '100 ml', qty: 2 }] });
    expect(quote.body.total).toBe(3798);

    const r = await a.post('/api/orders').set(H).send({ items: [{ slug: 'moonlit', size: '100 ml', qty: 2 }], address });
    expect(r.status).toBe(201);
    expect(r.body.razorpay.amount).toBe(379800); // paise
    const { id } = r.body.order;
    const oid = r.body.razorpay.orderId;

    // forged signature is rejected
    expect((await a.post(`/api/orders/${id}/verify`).set(H).send({ razorpay_order_id: oid, razorpay_payment_id: 'pay_1', razorpay_signature: 'nope' })).status).toBe(400);

    const v = await a.post(`/api/orders/${id}/verify`).set(H).send({ razorpay_order_id: oid, razorpay_payment_id: 'pay_1', razorpay_signature: sign(oid, 'pay_1') });
    expect(v.status).toBe(200);
    expect(v.body.order.status).toBe('paid');
    expect((await Product.findOne({ slug: 'moonlit' })).variants[0].stock).toBe(1);

    // the webhook for the same payment does not deduct again
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: oid, method: 'upi' } } } });
    const ws = crypto.createHmac('sha256', 'test_webhook_secret').update(body).digest('hex');
    expect((await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('X-Razorpay-Signature', ws).send(body)).status).toBe(200);
    expect((await Product.findOne({ slug: 'moonlit' })).variants[0].stock).toBe(1);

    const mine = await a.get('/api/me/orders');
    expect(mine.body.orders).toHaveLength(1);
  });

  test('another customer cannot verify or see my order', async () => {
    const a = await agentFor('first@example.in');
    const r = await a.post('/api/orders').set(H).send({ items: [{ slug: 'moonlit', size: '100 ml', qty: 1 }], address });
    const b = await agentFor('second@example.in');
    const oid = r.body.razorpay.orderId;
    const x = await b.post(`/api/orders/${r.body.order.id}/verify`).set(H).send({ razorpay_order_id: oid, razorpay_payment_id: 'pay_x', razorpay_signature: sign(oid, 'pay_x') });
    expect(x.status).toBe(404);
  });

  test('last bottle: two buyers, one gets it, the other is flagged for refund', async () => {
    const a = await agentFor('a@example.in');
    const b = await agentFor('b@example.in');
    const ra = await a.post('/api/orders').set(H).send({ items: [{ slug: 'haze', size: '100 ml', qty: 1 }], address });
    const rb = await b.post('/api/orders').set(H).send({ items: [{ slug: 'haze', size: '100 ml', qty: 1 }], address });
    const pa = await a.post(`/api/orders/${ra.body.order.id}/verify`).set(H).send({ razorpay_order_id: ra.body.razorpay.orderId, razorpay_payment_id: 'pay_a', razorpay_signature: sign(ra.body.razorpay.orderId, 'pay_a') });
    const pb = await b.post(`/api/orders/${rb.body.order.id}/verify`).set(H).send({ razorpay_order_id: rb.body.razorpay.orderId, razorpay_payment_id: 'pay_b', razorpay_signature: sign(rb.body.razorpay.orderId, 'pay_b') });
    expect(pa.body.order.status).toBe('paid');
    expect(pb.body.order.status).toBe('needs_attention');
    expect((await Product.findOne({ slug: 'haze' })).variants[0].stock).toBe(0);
    // sold out now
    expect((await a.post('/api/cart/quote').set(H).send({ items: [{ slug: 'haze', size: '100 ml', qty: 1 }] })).status).toBe(409);
  });

  test('admin: only admins, stock edit, cancel restores stock', async () => {
    const cust = await agentFor('notadmin@example.in');
    expect((await cust.get('/api/admin/stats')).status).toBe(403);

    const admin = new User({ name: 'Owner', email: 'owner@example.in', role: 'admin' });
    await admin.setPassword('very-strong-pass-1');
    await admin.save();
    const ad = request.agent(app);
    expect((await ad.post('/api/auth/login').set(H).send({ email: 'owner@example.in', password: 'very-strong-pass-1' })).status).toBe(200);

    const stats = await ad.get('/api/admin/stats');
    expect(stats.status).toBe(200);
    expect(stats.body.attention).toBe(1);

    const p = await Product.findOne({ slug: 'moonlit' });
    await ad.patch(`/api/admin/products/${p._id}/stock`).set(H).send({ variantId: p.variants[0]._id.toString(), stock: 10 }).expect(200);

    const paid = await Order.findOne({ status: 'paid', 'items.name': 'Moonlit' });
    const before = (await Product.findOne({ slug: 'moonlit' })).variants[0].stock;
    await ad.patch(`/api/admin/orders/${paid._id}/status`).set(H).send({ status: 'cancelled', note: 'Customer request' }).expect(200);
    expect((await Product.findOne({ slug: 'moonlit' })).variants[0].stock).toBe(before + paid.items[0].qty);

    // create + hide a product
    const np = await ad.post('/api/admin/products').set(H).send({ slug: 'lexaria', name: 'Lexaria', family: 'Fresh', variants: [{ size: '100 ml', price: 1899, stock: 4 }] });
    expect(np.status).toBe(201);
    await ad.delete(`/api/admin/products/${np.body.product._id}`).set(H).expect(200);
    expect((await request(app).get('/api/products')).body.products.map((x) => x.slug)).not.toContain('lexaria');
  });

  test('unpaid orders expire', async () => {
    await Order.updateMany({ status: 'pending_payment' }, { $set: { createdAt: new Date(Date.now() - 3600 * 1000) } });
    expect(await expirePendingOrders()).toBeGreaterThan(0);
    expect(await Order.countDocuments({ status: 'pending_payment' })).toBe(0);
  });

  test('contact messages are saved', async () => {
    expect((await request(app).post('/api/contact').set(H).send({ name: 'Ravi', email: 'ravi@example.in', message: 'Do you ship to Dubai?' })).status).toBe(201);
  });
});
