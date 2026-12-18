const mongoose = require('mongoose');

const STATUSES = [
  'pending_payment', // created, waiting for Razorpay
  'paid', // payment verified, stock deducted
  'needs_attention', // paid but stock ran out between checkout and payment: refund or restock
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variant: { type: mongoose.Schema.Types.ObjectId, required: true },
    name: String,
    size: String,
    image: String,
    unitPrice: Number, // rupees, captured at checkout
    qty: { type: Number, min: 1 },
    lineTotal: Number,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    number: { type: String, unique: true, index: true }, // human-friendly, e.g. CB-20261217-4821
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    email: String,
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    subtotal: Number,
    shipping: Number,
    total: Number, // rupees
    currency: { type: String, default: 'INR' },
    address: {
      name: String,
      phone: String,
      line1: String,
      line2: String,
      city: String,
      state: String,
      pincode: String,
    },
    status: { type: String, enum: STATUSES, default: 'pending_payment', index: true },
    stockDeducted: { type: Boolean, default: false },
    payment: {
      provider: { type: String, default: 'razorpay' },
      razorpayOrderId: { type: String, index: true },
      razorpayPaymentId: String,
      paidAt: Date,
      method: String,
    },
    tracking: { carrier: String, number: String },
    history: [{ status: String, at: { type: Date, default: Date.now }, note: String, _id: false }],
  },
  { timestamps: true }
);

orderSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    number: this.number,
    status: this.status,
    items: this.items.map((i) => ({
      productId: i.product.toString(),
      name: i.name,
      size: i.size,
      image: i.image,
      unitPrice: i.unitPrice,
      qty: i.qty,
      lineTotal: i.lineTotal,
    })),
    subtotal: this.subtotal,
    shipping: this.shipping,
    total: this.total,
    address: this.address,
    tracking: this.tracking || null,
    createdAt: this.createdAt,
    paidAt: this.payment && this.payment.paidAt,
  };
};

module.exports = mongoose.model('Order', orderSchema);
module.exports.STATUSES = STATUSES;
