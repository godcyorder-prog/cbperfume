// Order state changes that touch stock live here, so the payment route and the
// webhook share exactly the same (idempotent) logic.
const Order = require('../models/Order');
const Product = require('../models/Product');
const config = require('../config');
const { logStock } = require('./stocklog');

/**
 * Deduct stock for every line. Each line is a conditional atomic update
 * (only succeeds if enough stock remains), so two customers can never buy
 * the last bottle twice. If any line fails, already-deducted lines are rolled back.
 * @returns {Promise<boolean>} true when all lines were deducted
 */
async function deductStock(order) {
  const done = [];
  for (const it of order.items) {
    const r = await Product.updateOne(
      { _id: it.product, variants: { $elemMatch: { _id: it.variant, stock: { $gte: it.qty } } } },
      { $inc: { 'variants.$.stock': -it.qty } }
    );
    if (r.modifiedCount !== 1) {
      for (const d of done) {
        await Product.updateOne({ _id: d.product, 'variants._id': d.variant }, { $inc: { 'variants.$.stock': d.qty } });
      }
      return false;
    }
    done.push(it);
  }
  await logStock(order.items.map((it) => ({ product: it.product, variant: it.variant, productName: it.name, size: it.size, change: -it.qty, reason: 'sale', ref: order.number })));
  return true;
}

async function restoreStock(order) {
  for (const it of order.items) {
    await Product.updateOne({ _id: it.product, 'variants._id': it.variant }, { $inc: { 'variants.$.stock': it.qty } });
  }
  await logStock(order.items.map((it) => ({ product: it.product, variant: it.variant, productName: it.name, size: it.size, change: it.qty, reason: 'order_cancelled', ref: order.number })));
}

/**
 * Mark an order paid. Safe to call more than once (browser callback + webhook):
 * only the first call that flips status from pending_payment does any work.
 */
async function markPaid(razorpayOrderId, { paymentId, method } = {}) {
  const order = await Order.findOneAndUpdate(
    { 'payment.razorpayOrderId': razorpayOrderId, status: { $in: ['pending_payment', 'cancelled'] }, stockDeducted: false },
    {
      $set: { status: 'paid', 'payment.razorpayPaymentId': paymentId, 'payment.paidAt': new Date(), 'payment.method': method },
      $push: { history: { status: 'paid', note: 'Payment verified' } },
    },
    { returnDocument: 'after' }
  );
  if (!order) return Order.findOne({ 'payment.razorpayOrderId': razorpayOrderId }); // already handled

  const ok = await deductStock(order);
  if (ok) {
    order.stockDeducted = true;
  } else {
    order.status = 'needs_attention';
    order.history.push({ status: 'needs_attention', note: 'Paid, but stock ran out. Refund or restock.' });
  }
  await order.save();
  return order;
}

/** Cancel unpaid orders after the TTL. Run on an interval from server.js. */
async function expirePendingOrders(now = Date.now()) {
  const cutoff = new Date(now - config.shop.pendingOrderTtlMinutes * 60 * 1000);
  const r = await Order.updateMany(
    { status: 'pending_payment', createdAt: { $lt: cutoff } },
    { $set: { status: 'cancelled' }, $push: { history: { status: 'cancelled', note: 'Payment not completed in time' } } }
  );
  return r.modifiedCount;
}

module.exports = { deductStock, restoreStock, markPaid, expirePendingOrders };
