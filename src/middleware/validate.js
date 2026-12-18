const { z } = require('zod');
const { badRequest } = require('../lib/errors');

// Validate req.body (or another part) against a zod schema; replaces it with the parsed value.
const validate = (schema, part = 'body') => (req, _res, next) => {
  const r = schema.safeParse(req[part]);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(badRequest(details[0]?.message || 'Invalid input.', details));
  }
  req[part] = r.data;
  next();
};

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(120);
const phone = z
  .string()
  .trim()
  .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.');
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must include a letter.')
  .regex(/\d/, 'Password must include a number.');

const address = z.object({
  name: z.string().trim().min(2, 'Enter the recipient name.').max(80),
  phone,
  line1: z.string().trim().min(4, 'Enter the address.').max(160),
  line2: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(2, 'Enter the city.').max(60),
  state: z.string().trim().min(2, 'Enter the state.').max(60),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code.'),
});

const schemas = {
  register: z.object({ name: z.string().trim().min(2, 'Enter your name.').max(80), email, password, phone: phone.optional() }),
  // "email" holds an email (customers) or a username (admins).
  login: z.object({ email: z.string().trim().toLowerCase().min(1, 'Enter your username or email.').max(120), password: z.string().min(1, 'Enter your password.').max(128) }),
  profile: z.object({ name: z.string().trim().min(2).max(80).optional(), phone: phone.optional(), address: address.optional() }),
  changePassword: z.object({ current: z.string().min(1).max(128), next: password }),
  changeEmail: z.object({ email, password: z.string().min(1, 'Enter your current password.').max(128) }),
  forgot: z.object({ email }),
  // New admin login: stricter than customer passwords (12+ characters, like `npm run create-admin`).
  newAdmin: z.object({
    name: z.string().trim().min(2, 'Enter a name.').max(80),
    email,
    password: password.and(z.string().min(12, 'Admin passwords must be at least 12 characters.')),
  }),
  reset: z.object({ token: z.string().trim().regex(/^[a-f0-9]{64}$/, 'This reset link is invalid.'), password }),
  cart: z.object({
    items: z
      .array(
        z.object({
          slug: z.string().trim().min(1).max(80),
          size: z.string().trim().min(1).max(20),
          qty: z.number().int().min(1).max(50),
        })
      )
      .min(1, 'Your bag is empty.')
      .max(30),
  }),
  checkout: z.object({
    items: z
      .array(z.object({ slug: z.string().trim().min(1).max(80), size: z.string().trim().min(1).max(20), qty: z.number().int().min(1).max(50) }))
      .min(1, 'Your bag is empty.')
      .max(30),
    address,
    saveAddress: z.boolean().optional().default(true),
  }),
  verifyPayment: z.object({
    razorpay_order_id: z.string().min(1).max(64),
    razorpay_payment_id: z.string().min(1).max(64),
    razorpay_signature: z.string().min(1).max(256),
  }),
  review: z.object({
    productId: z.string().regex(/^[a-f0-9]{24}$/i, 'Choose a perfume.'),
    rating: z.number().int().min(1, 'Choose 1 to 5 stars.').max(5, 'Choose 1 to 5 stars.'),
    text: z.string().trim().max(1000, 'Keep the review under 1000 characters.').optional(),
  }),
  contact: z.object({
    name: z.string().trim().min(2, 'Enter your name.').max(80),
    email,
    phone: phone.optional().or(z.literal('')),
    message: z.string().trim().min(5, 'Write a short message.').max(2000),
  }),
  product: z.object({
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]+$/, 'Slug may only use a-z, 0-9 and dashes.').max(80),
    name: z.string().trim().min(1).max(80),
    family: z.enum(['Woody', 'Oriental', 'Floral', 'Fruity', 'Fresh']),
    notes: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
    description: z.string().trim().max(2000).default(''),
    character: z.string().trim().max(40).optional().default(''),
    images: z.array(z.string().trim().max(300)).max(8).default([]),
    variants: z
      .array(
        z.object({
          _id: z.string().optional(),
          size: z.string().trim().min(1).max(20),
          sku: z.string().trim().max(40).optional(),
          price: z.number().min(0).max(1000000),
          mrp: z.number().min(0).max(1000000).optional().nullable(),
          stock: z.number().int().min(0).max(1000000),
        })
      )
      .min(1, 'Add at least one size.'),
    isLatest: z.boolean().default(false),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().default(0),
    reviewCount: z.number().int().min(0).default(0),
  }),
  stock: z.object({ variantId: z.string().min(1), stock: z.number().int().min(0).max(1000000) }),
  stockAdjust: z.object({
    variantId: z.string().min(1),
    change: z.number().int().min(-1000000).max(1000000).refine((n) => n !== 0, 'Enter a number other than 0.'),
    reason: z.enum(['restock', 'damaged', 'correction', 'returned', 'other']),
    note: z.string().trim().max(200).optional().default(''),
  }),
  stockBulk: z.object({
    items: z
      .array(z.object({ productId: z.string().min(1), variantId: z.string().min(1), stock: z.number().int().min(0).max(1000000) }))
      .min(1, 'Nothing to save.')
      .max(500),
  }),
  customerBlock: z.object({ blocked: z.boolean() }),
  orderStatus: z.object({
    status: z.enum(['paid', 'needs_attention', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']),
    note: z.string().trim().max(300).optional(),
    tracking: z.object({ carrier: z.string().trim().max(60).optional(), number: z.string().trim().max(60).optional() }).optional(),
  }),
};

module.exports = { validate, schemas, z };
