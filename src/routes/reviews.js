// Customer reviews and notifications (shown in the website's profile popup and bell).
const router = require('express').Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const Review = require('../models/Review');
const { validate, schemas } = require('../middleware/validate');
const { requireUser } = require('../middleware/auth');
const { ah, badRequest } = require('../lib/errors');

// Perfumes this customer has received (delivered orders), newest first, one entry per perfume.
async function receivedProducts(userId) {
  const orders = await Order.find({ user: userId, status: 'delivered' }).sort({ updatedAt: -1 }).limit(100);
  const seen = new Map();
  for (const o of orders) for (const i of o.items) if (!seen.has(String(i.product))) seen.set(String(i.product), { at: o.updatedAt, image: i.image, name: i.name });
  return seen;
}

router.get(
  '/me/reviews',
  requireUser,
  ah(async (req, res) => {
    const received = await receivedProducts(req.user._id);
    const [products, reviews] = await Promise.all([
      Product.find({ _id: { $in: [...received.keys()] } }).select('name slug images'),
      Review.find({ user: req.user._id }).sort({ updatedAt: -1 }),
    ]);
    const byId = new Map(products.map((p) => [String(p._id), p]));
    const mine = new Map(reviews.map((r) => [String(r.product), r]));
    const items = [...received.entries()]
      .filter(([id]) => byId.has(id))
      .map(([id, r]) => {
        const p = byId.get(id);
        const rv = mine.get(id);
        return {
          productId: id,
          slug: p.slug,
          name: p.name,
          image: p.images[0] || r.image || '',
          review: rv ? { rating: rv.rating, text: rv.text, updatedAt: rv.updatedAt } : null,
        };
      });
    res.json({ items });
  })
);

// Write or update a review. Only for perfumes from a delivered order.
router.post(
  '/me/reviews',
  requireUser,
  validate(schemas.review),
  ah(async (req, res) => {
    const received = await receivedProducts(req.user._id);
    if (!received.has(req.body.productId)) throw badRequest('You can review a perfume once your order has been delivered.');
    const review = await Review.findOneAndUpdate(
      { user: req.user._id, product: req.body.productId },
      { $set: { rating: req.body.rating, text: req.body.text || '' } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    res.json({ review: { rating: review.rating, text: review.text, updatedAt: review.updatedAt } });
  })
);

// Order updates and "review your perfume" reminders, newest first. Read/unread is kept by the browser.
const STATUS_TEXT = {
  paid: 'Payment received. We are preparing your order.',
  needs_attention: 'We are checking your order and will contact you shortly.',
  processing: 'Your order is being packed.',
  shipped: 'Your order is on its way.',
  delivered: 'Your order has been delivered. Enjoy your perfume!',
  cancelled: 'Your order was cancelled.',
  refunded: 'Your order was refunded.',
};
router.get(
  '/me/notifications',
  requireUser,
  ah(async (req, res) => {
    const orders = await Order.find({ user: req.user._id, status: { $ne: 'pending_payment' } }).sort({ updatedAt: -1 }).limit(30);
    const list = [];
    for (const o of orders) {
      const steps = (o.history || []).filter((h) => STATUS_TEXT[h.status]).map((h) => ({ status: h.status, at: h.at }));
      // The current status may be newer than the last recorded step.
      if (!steps.length || steps[steps.length - 1].status !== o.status) if (STATUS_TEXT[o.status]) steps.push({ status: o.status, at: o.updatedAt });
      for (const s of steps) {
        let text = STATUS_TEXT[s.status];
        if (s.status === 'shipped' && o.tracking && o.tracking.number) text += ` Tracking: ${[o.tracking.carrier, o.tracking.number].filter(Boolean).join(' ')}.`;
        list.push({ id: `${o.number}:${s.status}`, kind: 'order', title: `Order ${o.number}`, text, at: s.at });
      }
    }
    const received = await receivedProducts(req.user._id);
    const reviewed = new Set((await Review.find({ user: req.user._id }).select('product')).map((r) => String(r.product)));
    for (const [id, r] of received) {
      if (!reviewed.has(id)) list.push({ id: `review:${id}`, kind: 'review', title: `How is ${r.name}?`, text: 'Tell us what you think. Write a review.', at: r.at });
    }
    list.sort((a, b) => new Date(b.at) - new Date(a.at));
    res.json({ notifications: list.slice(0, 40) });
  })
);

module.exports = router;
