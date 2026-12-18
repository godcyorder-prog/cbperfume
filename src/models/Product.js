const mongoose = require('mongoose');

const FAMILIES = ['Woody', 'Oriental', 'Floral', 'Fruity', 'Fresh'];

const variantSchema = new mongoose.Schema({
  size: { type: String, required: true, trim: true, maxlength: 20 }, // e.g. "100 ml"
  sku: { type: String, trim: true, maxlength: 40 },
  price: { type: Number, required: true, min: 0 }, // rupees
  mrp: { type: Number, min: 0 }, // original price, shown struck through
  stock: { type: Number, required: true, min: 0, default: 0 },
});

const productSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 80 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    family: { type: String, enum: FAMILIES, required: true, index: true },
    notes: [{ type: String, trim: true, maxlength: 40 }], // headline notes shown on cards
    description: { type: String, trim: true, maxlength: 2000 },
    character: { type: String, trim: true, maxlength: 40 }, // e.g. "Bold", "Calm"
    images: [{ type: String, trim: true }], // URLs, e.g. /media/<id>
    variants: { type: [variantSchema], validate: (v) => Array.isArray(v) && v.length > 0 },
    isLatest: { type: Boolean, default: false }, // "Latest creation" badge
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

productSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    slug: this.slug,
    name: this.name,
    family: this.family,
    notes: this.notes,
    description: this.description,
    character: this.character || '',
    images: this.images,
    isNew: this.isLatest,
    reviewCount: this.reviewCount,
    variants: this.variants.map((v) => ({
      id: v._id.toString(),
      size: v.size,
      price: v.price,
      mrp: v.mrp || null,
      inStock: v.stock > 0,
      // Exact stock is only shown when it is low, to create honest urgency.
      lowStock: v.stock > 0 && v.stock <= 5 ? v.stock : null,
    })),
  };
};

module.exports = mongoose.model('Product', productSchema);
module.exports.FAMILIES = FAMILIES;
