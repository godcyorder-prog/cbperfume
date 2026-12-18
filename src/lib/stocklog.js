// Writes stock history rows. Logging must never break a sale or an admin save,
// so failures are reported in the server log and otherwise ignored.
const StockLog = require('../models/StockLog');

async function logStock(rows) {
  const list = (Array.isArray(rows) ? rows : [rows]).filter((r) => r && r.change);
  if (!list.length) return;
  try {
    await StockLog.insertMany(list, { ordered: false });
  } catch (e) {
    console.error('[stocklog]', e.message);
  }
}

// Who made an admin change, for the log.
const adminName = (user) => (user ? user.username || user.email : '');

module.exports = { logStock, adminName };
