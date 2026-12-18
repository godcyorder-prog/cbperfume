const mongoose = require('mongoose');

// One row per stock change: admin adjustments, bulk edits, sales and cancelled orders.
const REASONS = ['restock', 'damaged', 'correction', 'returned', 'other', 'set', 'bulk', 'edit', 'sale', 'order_cancelled'];

const stockLogSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variant: { type: mongoose.Schema.Types.ObjectId, required: true },
    productName: { type: String, maxlength: 80 },
    size: { type: String, maxlength: 20 },
    change: { type: Number, required: true }, // +5 restock, -1 sale, ...
    after: Number, // stock after the change, when known
    reason: { type: String, enum: REASONS, required: true },
    note: { type: String, trim: true, maxlength: 200 },
    ref: { type: String, maxlength: 40 }, // order number for sales / cancellations
    by: { type: String, maxlength: 120 }, // admin who made it; empty for automatic changes
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
stockLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('StockLog', stockLogSchema);
module.exports.REASONS = REASONS;
