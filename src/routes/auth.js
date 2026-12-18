const router = require('express').Router();
const User = require('../models/User');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { validate, schemas } = require('../middleware/validate');
const { issueSession, clearSession, requireUser } = require('../middleware/auth');
const { limiters } = require('../middleware/security');
const { ah, unauthorized, forbidden, badRequest, notFound, conflict } = require('../lib/errors');
const crypto = require('crypto');
const config = require('../config');
const { sendMail } = require('../lib/mailer');

const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

router.post(
  '/auth/register',
  limiters.auth,
  validate(schemas.register),
  ah(async (req, res) => {
    const { name, email, password, phone } = req.body;
    const user = new User({ name, email, phone });
    await user.setPassword(password);
    await user.save();
    issueSession(res, user);
    res.status(201).json({ user: user.toPublic() });
  })
);

router.post(
  '/auth/login',
  limiters.auth,
  validate(schemas.login),
  ah(async (req, res) => {
    const id = req.body.email;
    // Contains "@" → email (customers); otherwise an admin username.
    const user = await User.findOne(id.includes('@') ? { email: id } : { username: id, role: 'admin' }).select('+passwordHash');
    // Same message whether the name or the password is wrong.
    if (!user || !(await user.checkPassword(req.body.password))) throw unauthorized(id.includes('@') ? 'Email or password is incorrect.' : 'Username or password is incorrect.');
    if (user.blocked) throw forbidden('This account has been blocked. Please contact CB Perfume.');
    user.lastLoginAt = new Date();
    await user.save();
    issueSession(res, user);
    res.json({ user: user.toPublic() });
  })
);

// Admin forgot password (admin panel only). Always answers the same way,
// so nobody can find out which emails are admin accounts.
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
router.post(
  '/auth/forgot',
  limiters.forgot,
  validate(schemas.forgot),
  ah(async (req, res) => {
    const user = await User.findOne({ email: req.body.email, role: 'admin' });
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      user.resetTokenHash = sha256(token);
      user.resetTokenExpires = new Date(Date.now() + config.resetTokenMinutes * 60 * 1000);
      await user.save();
      const link = `${config.adminUrl}/#reset=${token}`;
      const mins = config.resetTokenMinutes;
      // Not awaited: the reply takes the same time whether or not the email exists.
      sendMail({
        to: user.email,
        subject: 'Reset your CB Perfume admin password',
        text: `Hi ${user.name},\n\nSomeone (hopefully you) asked to reset the password for your CB Perfume account.\n\nOpen this link to choose a new password. It works once and expires in ${mins} minutes:\n${link}\n\nIf you did not ask for this, you can ignore this email; your password stays the same.\n\nCB Perfume`,
        html: `<p>Hi ${escapeHtml(user.name)},</p><p>Someone (hopefully you) asked to reset the password for your CB Perfume account.</p><p><a href="${escapeHtml(link)}">Choose a new password</a>. This link works once and expires in ${mins} minutes.</p><p>If you did not ask for this, you can ignore this email; your password stays the same.</p><p>CB Perfume</p>`,
      }).catch((e) => console.error('[mail] reset email failed:', e.message));
    }
    res.json({ ok: true, message: 'If that email belongs to an admin account, we have sent a link to reset the password.' });
  })
);

router.post(
  '/auth/reset',
  limiters.reset,
  validate(schemas.reset),
  ah(async (req, res) => {
    const user = await User.findOne({ resetTokenHash: sha256(req.body.token), resetTokenExpires: { $gt: new Date() }, role: 'admin' }).select('+passwordHash +resetTokenHash +resetTokenExpires');
    if (!user) throw badRequest('This reset link is invalid or has expired. Please ask for a new one.');
    await user.setPassword(req.body.password);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1; // signs out every other device
    user.lastLoginAt = new Date();
    await user.save();
    issueSession(res, user);
    res.json({ user: user.toPublic() });
  })
);

router.post('/auth/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  const u = req.user;
  res.json({ user: u ? u.toPublic() : null, ...(u && u.role === 'admin' ? { adminUrl: config.adminUrl } : {}) });
});

router.patch(
  '/me',
  requireUser,
  validate(schemas.profile),
  ah(async (req, res) => {
    Object.assign(req.user, req.body);
    await req.user.save();
    res.json({ user: req.user.toPublic() });
  })
);

router.post(
  '/me/password',
  requireUser,
  limiters.auth,
  validate(schemas.changePassword),
  ah(async (req, res) => {
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!(await user.checkPassword(req.body.current))) throw badRequest('Current password is incorrect.');
    await user.setPassword(req.body.next);
    user.tokenVersion = (user.tokenVersion || 0) + 1; // logs out other devices
    await user.save();
    issueSession(res, user);
    res.json({ ok: true });
  })
);

// Change the sign-in email. Needs the current password.
router.post(
  '/me/email',
  requireUser,
  limiters.auth,
  validate(schemas.changeEmail),
  ah(async (req, res) => {
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!(await user.checkPassword(req.body.password))) throw badRequest('Current password is incorrect.');
    if (req.body.email !== user.email) {
      if (await User.exists({ email: req.body.email })) throw conflict('An account with this email already exists.');
      user.email = req.body.email;
      await user.save();
    }
    res.json({ user: user.toPublic() });
  })
);

router.get(
  '/me/orders',
  requireUser,
  ah(async (req, res) => {
    const orders = await Order.find({ user: req.user._id, status: { $ne: 'pending_payment' } }).sort({ createdAt: -1 }).limit(50);
    res.json({ orders: orders.map((o) => o.toPublic()) });
  })
);

// Wishlist: toggle a product by slug.
router.post(
  '/me/wishlist/:slug',
  requireUser,
  ah(async (req, res) => {
    const p = await Product.findOne({ slug: req.params.slug, isActive: true }).select('_id');
    if (!p) throw notFound('Product not found.');
    const has = req.user.wishlist.some((id) => id.equals(p._id));
    req.user.wishlist = has ? req.user.wishlist.filter((id) => !id.equals(p._id)) : [...req.user.wishlist, p._id];
    await req.user.save();
    res.json({ inWishlist: !has, wishlist: req.user.wishlist.map(String) });
  })
);

module.exports = router;
