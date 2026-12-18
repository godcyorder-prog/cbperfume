// Prices are always computed on the server from the database.
// The browser only sends product slug, size and quantity.
const config = require('../config');
const { badRequest, conflict } = require('./errors');

/**
 * @param {Array<{slug:string,size:string,qty:number}>} cartItems
 * @param {Map<string, object>} productsBySlug  active products from the DB
 * @returns {{items:Array, subtotal:number, shipping:number, total:number}}
 */
function priceCart(cartItems, productsBySlug, shop = config.shop) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) throw badRequest('Your bag is empty.');

  // Merge duplicate lines (same product + size).
  const merged = new Map();
  for (const it of cartItems) {
    const key = `${it.slug}::${it.size}`;
    merged.set(key, { slug: it.slug, size: it.size, qty: (merged.get(key)?.qty || 0) + it.qty });
  }

  const items = [];
  const problems = [];
  for (const { slug, size, qty } of merged.values()) {
    const p = productsBySlug.get(slug);
    if (!p || !p.isActive) {
      problems.push({ slug, size, reason: 'unavailable' });
      continue;
    }
    const v = p.variants.find((x) => x.size === size);
    if (!v) {
      problems.push({ slug, size, reason: 'size_unavailable' });
      continue;
    }
    if (qty > shop.maxQtyPerItem) throw badRequest(`You can order up to ${shop.maxQtyPerItem} of each item.`);
    if (v.stock < qty) {
      problems.push({ slug, size, reason: 'insufficient_stock', available: v.stock });
      continue;
    }
    items.push({
      product: p._id,
      variant: v._id,
      name: p.name,
      size: v.size,
      image: (p.images && p.images[0]) || '',
      unitPrice: v.price,
      qty,
      lineTotal: v.price * qty,
    });
  }

  if (problems.length) throw conflict('Some items in your bag are no longer available.', problems);

  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const shipping = subtotal >= shop.freeShippingThreshold ? 0 : shop.shippingFee;
  return { items, subtotal, shipping, total: subtotal + shipping };
}

function orderNumber(now = new Date()) {
  const d = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `CB-${d}-${rand}`;
}

module.exports = { priceCart, orderNumber };
