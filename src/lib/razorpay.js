const crypto = require('crypto');
const config = require('../config');

let client = null;
function getClient() {
  if (!config.razorpay.keyId || !config.razorpay.keySecret) {
    const e = new Error('Payments are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
    e.status = 503;
    throw e;
  }
  if (!client) {
    const Razorpay = require('razorpay');
    client = new Razorpay({ key_id: config.razorpay.keyId, key_secret: config.razorpay.keySecret });
  }
  return client;
}

// Allows tests to swap in a fake client.
function setClient(fake) {
  client = fake;
}

/** Create a Razorpay order. Amount is in rupees; Razorpay wants paise. */
async function createRazorpayOrder({ amountRupees, receipt, notes }) {
  return getClient().orders.create({
    amount: Math.round(amountRupees * 100),
    currency: 'INR',
    receipt,
    notes,
  });
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a), 'utf8');
  const bb = Buffer.from(String(b), 'utf8');
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Checkout signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
function verifyPaymentSignature({ orderId, paymentId, signature }, secret = config.razorpay.keySecret) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqual(expected, signature);
}

/** Webhook signature: HMAC_SHA256(raw request body, webhook_secret). */
function verifyWebhookSignature(rawBody, signature, secret = config.razorpay.webhookSecret) {
  if (!rawBody || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

module.exports = { createRazorpayOrder, verifyPaymentSignature, verifyWebhookSignature, setClient };
