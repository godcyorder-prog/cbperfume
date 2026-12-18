const router = require('express').Router();
const multer = require('multer');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const Message = require('../models/Message');
const StockLog = require('../models/StockLog');
const { logStock, adminName } = require('../lib/stocklog');
const config = require('../config');
const { requireAdmin } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');
const { saveImage, deleteImage } = require('../lib/media');
const { restoreStock } = require('../lib/orders');
const { ah, notFound, badRequest, conflict } = require('../lib/errors');
const { limiters } = require('../middleware/security');

router.use(requireAdmin);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.uploads.maxBytes, files: 8 } });

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const page = (req) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const p = Math.max(1, Number(req.query.page) || 1);
  return { limit, skip: (p - 1) * limit, page: p };
};

/* ---------- dashboard ---------- */
router.get(
  '/stats',
  ah(async (_req, res) => {
    const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    const paidStatuses = ['paid', 'processing', 'shipped', 'delivered'];
    const [revenue30, orders30, toShip, attention, lowStock, customers, newMessages] = await Promise.all([
      Order.aggregate([{ $match: { status: { $in: paidStatuses }, 'payment.paidAt': { $gte: since } } }, { $group: { _id: null, sum: { $sum: '$total' } } }]),
      Order.countDocuments({ status: { $in: paidStatuses }, 'payment.paidAt': { $gte: since } }),
      Order.countDocuments({ status: { $in: ['paid', 'processing'] } }),
      Order.countDocuments({ status: 'needs_attention' }),
      Product.aggregate([{ $match: { isActive: true } }, { $unwind: '$variants' }, { $match: { 'variants.stock': { $lte: 5 } } }, { $project: { name: 1, slug: 1, size: '$variants.size', stock: '$variants.stock' } }]),
      User.countDocuments({ role: 'customer' }),
      Message.countDocuments({ status: 'new' }),
    ]);
    res.json({ revenue30: revenue30[0]?.sum || 0, orders30, toShip, attention, lowStock, customers, newMessages });
  })
);

/* ---------- products ---------- */
router.get(
  '/products',
  ah(async (_req, res) => {
    const list = await Product.find().sort({ sortOrder: 1, createdAt: 1 });
    res.json({ products: list });
  })
);

router.post(
  '/products',
  validate(schemas.product),
  ah(async (req, res) => {
    const p = await Product.create(req.body);
    res.status(201).json({ product: p });
  })
);

router.put(
  '/products/:id',
  validate(schemas.product),
  ah(async (req, res) => {
    const p = await Product.findById(req.params.id);
    if (!p) throw notFound('Product not found.');
    // Keep existing variant ids so open orders still point at the right variant.
    const variants = req.body.variants.map(({ _id, ...rest }) => {
      const existing = _id && p.variants.id(_id);
      return existing ? Object.assign(existing, rest) : rest;
    });
    const before = new Map(p.variants.map((v) => [String(v._id), v.stock]));
    p.set({ ...req.body, variants });
    await p.save();
    await logStock(
      p.variants
        .map((v) => ({ v, was: before.has(String(v._id)) ? before.get(String(v._id)) : 0 }))
        .filter(({ v, was }) => v.stock !== was)
        .map(({ v, was }) => ({ product: p._id, variant: v._id, productName: p.name, size: v.size, change: v.stock - was, after: v.stock, reason: 'edit', by: adminName(req.user) }))
    );
    res.json({ product: p });
  })
);

router.patch(
  '/products/:id/stock',
  validate(schemas.stock),
  ah(async (req, res) => {
    const old = await Product.findOneAndUpdate(
      { _id: req.params.id, 'variants._id': req.body.variantId },
      { $set: { 'variants.$.stock': req.body.stock } },
      { returnDocument: 'before' }
    );
    if (!old) throw notFound('Product or size not found.');
    const v = old.variants.id(req.body.variantId);
    await logStock({ product: old._id, variant: v._id, productName: old.name, size: v.size, change: req.body.stock - v.stock, after: req.body.stock, reason: 'set', by: adminName(req.user) });
    res.json({ product: await Product.findById(old._id) });
  })
);

// Add or remove stock with a reason. Removing never takes stock below 0.
router.post(
  '/products/:id/stock-adjust',
  validate(schemas.stockAdjust),
  ah(async (req, res) => {
    const { variantId, change, reason, note } = req.body;
    const match = { _id: req.params.id, variants: { $elemMatch: { _id: variantId, ...(change < 0 ? { stock: { $gte: -change } } : {}) } } };
    const p = await Product.findOneAndUpdate(match, { $inc: { 'variants.$.stock': change } }, { returnDocument: 'after' });
    if (!p) {
      const exists = await Product.exists({ _id: req.params.id, 'variants._id': variantId });
      if (!exists) throw notFound('Product or size not found.');
      throw badRequest('Not enough stock to remove that many.');
    }
    const v = p.variants.id(variantId);
    await logStock({ product: p._id, variant: v._id, productName: p.name, size: v.size, change, after: v.stock, reason, note, by: adminName(req.user) });
    res.json({ product: p });
  })
);

// Save many stock numbers at once.
router.post(
  '/products/stock-bulk',
  validate(schemas.stockBulk),
  ah(async (req, res) => {
    let saved = 0;
    const missing = [];
    const logs = [];
    for (const it of req.body.items) {
      const old = await Product.findOneAndUpdate(
        { _id: it.productId, 'variants._id': it.variantId },
        { $set: { 'variants.$.stock': it.stock } },
        { returnDocument: 'before' }
      ).catch(() => null);
      if (!old) {
        missing.push(it);
        continue;
      }
      const v = old.variants.id(it.variantId);
      logs.push({ product: old._id, variant: v._id, productName: old.name, size: v.size, change: it.stock - v.stock, after: it.stock, reason: 'bulk', by: adminName(req.user) });
      saved++;
    }
    await logStock(logs);
    res.json({ saved, missing: missing.length });
  })
);

// Stock history, newest first. Optional ?product=<id>.
router.get(
  '/stock-log',
  ah(async (req, res) => {
    const filter = {};
    if (req.query.product) filter.product = String(req.query.product);
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
    const logs = await StockLog.find(filter).sort({ createdAt: -1 }).limit(limit).catch(() => []);
    res.json({ logs });
  })
);

// Soft delete: hides the product but keeps order history intact.
router.delete(
  '/products/:id',
  ah(async (req, res) => {
    const p = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { returnDocument: 'after' });
    if (!p) throw notFound('Product not found.');
    res.json({ product: p });
  })
);

/* ---------- images ---------- */
router.post(
  '/media',
  upload.array('images', 8),
  ah(async (req, res) => {
    if (!req.files || !req.files.length) throw badRequest('Choose at least one image.');
    const saved = [];
    for (const f of req.files) saved.push(await saveImage(f.buffer, f.originalname));
    res.status(201).json({ images: saved });
  })
);

router.delete(
  '/media/:id',
  ah(async (req, res) => {
    await deleteImage(req.params.id);
    res.json({ ok: true });
  })
);

// ?from=&to= as YYYY-MM-DD, whole days in India time (inclusive). Returns a Mongo range or null.
function dayRange(q) {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const from = day.test(String(q.from || '')) ? new Date(`${q.from}T00:00:00.000+05:30`) : null;
  const to = day.test(String(q.to || '')) ? new Date(`${q.to}T23:59:59.999+05:30`) : null;
  return from || to ? { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) } : null;
}

/* ---------- orders ---------- */
router.get(
  '/orders',
  ah(async (req, res) => {
    const { limit, skip, page: p } = page(req);
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status);
    else filter.status = { $ne: 'pending_payment' };
    if (req.query.q) {
      const rx = new RegExp(esc(String(req.query.q).slice(0, 60)), 'i');
      filter.$or = [{ number: rx }, { email: rx }, { 'address.name': rx }, { 'address.phone': rx }];
    }
    const range = dayRange(req.query);
    if (range) filter.createdAt = range;
    const [orders, total] = await Promise.all([Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit), Order.countDocuments(filter)]);
    res.json({ orders, total, page: p, pages: Math.ceil(total / limit) });
  })
);

router.get(
  '/orders/:id',
  ah(async (req, res) => {
    const o = await Order.findById(req.params.id).populate('user', 'name email phone');
    if (!o) throw notFound('Order not found.');
    res.json({ order: o });
  })
);

router.patch(
  '/orders/:id/status',
  validate(schemas.orderStatus),
  ah(async (req, res) => {
    const o = await Order.findById(req.params.id);
    if (!o) throw notFound('Order not found.');
    if (o.status === 'pending_payment' && req.body.status !== 'cancelled') throw badRequest('This order has not been paid yet.');
    const prev = o.status;
    o.status = req.body.status;
    if (req.body.tracking) o.tracking = { ...(o.tracking || {}), ...req.body.tracking };
    o.history.push({ status: o.status, note: req.body.note || `Changed from ${prev} by ${req.user.email}` });
    // Cancelling or refunding a paid order puts its stock back.
    if (['cancelled', 'refunded'].includes(o.status) && o.stockDeducted) {
      await restoreStock(o);
      o.stockDeducted = false;
    }
    await o.save();
    res.json({ order: o });
  })
);

/* ---------- people & inbox ---------- */
router.get(
  '/customers',
  ah(async (req, res) => {
    const all = req.query.export === '1';
    const { limit, skip, page: p } = all ? { limit: 10000, skip: 0, page: 1 } : page(req);
    const filter = { role: 'customer' };
    if (req.query.q) {
      const rx = new RegExp(esc(String(req.query.q).slice(0, 60)), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }
    if (req.query.status === 'blocked') filter.blocked = true;
    if (req.query.status === 'active') filter.blocked = { $ne: true };
    const range = dayRange(req.query); // joined between
    if (range) filter.createdAt = range;
    const [list, total] = await Promise.all([User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit), User.countDocuments(filter)]);
    res.json({ customers: list.map((u) => ({ ...u.toPublic(), blocked: !!u.blocked, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt })), total, page: p, pages: Math.ceil(total / limit) });
  })
);

router.get(
  '/customers/:id',
  ah(async (req, res) => {
    const u = await User.findOne({ _id: req.params.id, role: 'customer' });
    if (!u) throw notFound('Customer not found.');
    const orders = await Order.find({ user: u._id, status: { $ne: 'pending_payment' } }).sort({ createdAt: -1 }).limit(200);
    const spentStatuses = ['paid', 'processing', 'shipped', 'delivered'];
    const spent = orders.filter((o) => spentStatuses.includes(o.status)).reduce((s, o) => s + (o.total || 0), 0);
    res.json({
      customer: { ...u.toPublic(), blocked: !!u.blocked, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt },
      orders: orders.map((o) => ({ _id: o._id, number: o.number, createdAt: o.createdAt, status: o.status, total: o.total, items: o.items.reduce((s, i) => s + i.qty, 0) })),
      spent,
    });
  })
);

// Block stops login and ends the customer's current sessions; unblock allows them back.
router.patch(
  '/customers/:id/block',
  validate(schemas.customerBlock),
  ah(async (req, res) => {
    const u = await User.findOne({ _id: req.params.id, role: 'customer' });
    if (!u) throw notFound('Customer not found.');
    u.blocked = req.body.blocked;
    if (u.blocked) u.tokenVersion = (u.tokenVersion || 0) + 1;
    await u.save();
    res.json({ blocked: u.blocked });
  })
);

router.get(
  '/messages',
  ah(async (_req, res) => {
    const list = await Message.find().sort({ createdAt: -1 }).limit(500);
    res.json({ messages: list });
  })
);

router.patch(
  '/messages/:id',
  ah(async (req, res) => {
    const status = ['new', 'read', 'replied'].includes(req.body.status) ? req.body.status : 'read';
    const m = await Message.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' });
    if (!m) throw notFound('Message not found.');
    res.json({ message: m });
  })
);

/* ---------- admin accounts ---------- */
const adminView = (u, me) => ({ id: u._id.toString(), name: u.name, email: u.email, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt || null, isMe: u._id.equals(me._id) });

router.get(
  '/admins',
  ah(async (req, res) => {
    const list = await User.find({ role: 'admin' }).sort({ createdAt: 1 });
    res.json({ admins: list.map((u) => adminView(u, req.user)) });
  })
);

router.post(
  '/admins',
  limiters.auth,
  validate(schemas.newAdmin),
  ah(async (req, res) => {
    const { name, email, password } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw conflict(existing.role === 'admin' ? 'That email is already an admin.' : 'A customer account already uses this email. Use a different email for the admin login.');
    }
    const user = new User({ name, email, role: 'admin' });
    await user.setPassword(password);
    await user.save();
    res.status(201).json({ admin: adminView(user, req.user) });
  })
);

router.delete(
  '/admins/:id',
  ah(async (req, res) => {
    const user = await User.findOne({ _id: req.params.id, role: 'admin' });
    if (!user) throw notFound('Admin not found.');
    if (user._id.equals(req.user._id)) throw badRequest('You can’t remove your own admin account while signed in to it.');
    if ((await User.countDocuments({ role: 'admin' })) <= 1) throw badRequest('There must always be at least one admin.');
    await user.deleteOne();
    res.json({ ok: true });
  })
);

module.exports = router;
