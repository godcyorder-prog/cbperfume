// Public catalogue, cart pricing, checkout and payment.
const router = require('express').Router();
const express = require('express');
const Product = require('../models/Product');
const Order = require('../models/Order');
const config = require('../config');
const { validate, schemas } = require('../middleware/validate');
const { requireUser } = require('../middleware/auth');
const { limiters } = require('../middleware/security');
const { priceCart, orderNumber } = require('../lib/pricing');
const { createRazorpayOrder, verifyPaymentSignature, verifyWebhookSignature } = require('../lib/razorpay');
const { markPaid } = require('../lib/orders');
const { ah, notFound, badRequest } = require('../lib/errors');

async function activeProducts() {
  return Product.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 });
}

async function productsMapFor(slugs) {
  const list = await Product.find({ slug: { $in: [...new Set(slugs)] } });
  return new Map(list.map((p) => [p.slug, p]));
}

router.get(
  '/products',
  ah(async (req, res) => {
    const filter = { isActive: true };
    if (req.query.family) filter.family = String(req.query.family);
    const list = await Product.find(filter).sort({ sortOrder: 1, createdAt: 1 });
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ products: list.map((p) => p.toPublic()) });
  })
);

router.get(
  '/products/:slug',
  ah(async (req, res) => {
    const p = await Product.findOne({ slug: req.params.slug, isActive: true });
    if (!p) throw notFound('Product not found.');
    res.json({ product: p.toPublic() });
  })
);

// Price a bag without creating an order (used by the cart drawer).
router.post(
  '/cart/quote',
  validate(schemas.cart),
  ah(async (req, res) => {
    const map = await productsMapFor(req.body.items.map((i) => i.slug));
    const q = priceCart(req.body.items, map);
    res.json({
      items: q.items.map((i) => ({ name: i.name, size: i.size, unitPrice: i.unitPrice, qty: i.qty, lineTotal: i.lineTotal })),
      subtotal: q.subtotal,
      shipping: q.shipping,
      total: q.total,
      freeShippingThreshold: config.shop.freeShippingThreshold,
    });
  })
);

// Step 1 of checkout: create our order + a Razorpay order.
router.post(
  '/orders',
  requireUser,
  limiters.checkout,
  validate(schemas.checkout),
  ah(async (req, res) => {
    const { items: cart, address, saveAddress } = req.body;
    const map = await productsMapFor(cart.map((i) => i.slug));
    const q = priceCart(cart, map);

    const order = await Order.create({
      number: orderNumber(),
      user: req.user._id,
      email: req.user.email,
      items: q.items,
      subtotal: q.subtotal,
      shipping: q.shipping,
      total: q.total,
      address,
      history: [{ status: 'pending_payment', note: 'Order created' }],
    });

    let rp;
    try {
      rp = await createRazorpayOrder({ amountRupees: q.total, receipt: order.number, notes: { orderId: order._id.toString() } });
    } catch (e) {
      order.status = 'cancelled';
      order.history.push({ status: 'cancelled', note: 'Could not start payment' });
      await order.save();
      throw e;
    }
    order.payment.razorpayOrderId = rp.id;
    await order.save();

    if (saveAddress) {
      req.user.address = address;
      if (!req.user.phone) req.user.phone = address.phone;
      await req.user.save();
    }

    res.status(201).json({
      order: order.toPublic(),
      razorpay: {
        key: config.razorpay.keyId,
        orderId: rp.id,
        amount: rp.amount,
        currency: rp.currency || 'INR',
        name: 'CB Perfume',
        description: `Order ${order.number}`,
        prefill: { name: req.user.name, email: req.user.email, contact: address.phone },
      },
    });
  })
);

// Step 2: the browser sends Razorpay's response; we verify the signature.
router.post(
  '/orders/:id/verify',
  requireUser,
  validate(schemas.verifyPayment),
  ah(async (req, res) => {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) throw notFound('Order not found.');
    const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = req.body;
    if (oid !== order.payment.razorpayOrderId) throw badRequest('Payment does not match this order.');
    if (!verifyPaymentSignature({ orderId: oid, paymentId: pid, signature: sig })) throw badRequest('Payment could not be verified.');
    const updated = await markPaid(oid, { paymentId: pid });
    res.json({ order: updated.toPublic() });
  })
);

// Razorpay webhook (configure in Razorpay Dashboard → Webhooks, events: payment.captured, order.paid).
// Needs the raw body for signature checking, so it has its own body parser.
const webhook = express.Router();
webhook.post(
  '/payments/webhook',
  express.raw({ type: 'application/json', limit: '1mb' }),
  ah(async (req, res) => {
    const sig = req.get('X-Razorpay-Signature');
    if (!verifyWebhookSignature(req.body, sig)) return res.status(400).json({ error: 'Invalid signature.' });
    const evt = JSON.parse(req.body.toString('utf8'));
    const payment = evt.payload && evt.payload.payment && evt.payload.payment.entity;
    if ((evt.event === 'payment.captured' || evt.event === 'order.paid') && payment && payment.order_id) {
      await markPaid(payment.order_id, { paymentId: payment.id, method: payment.method });
    }
    res.json({ ok: true });
  })
);

module.exports = { router, webhook, activeProducts };
