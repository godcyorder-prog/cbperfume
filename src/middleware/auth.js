const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');
const { unauthorized, forbidden } = require('../lib/errors');

const COOKIE = 'cb_session';

function cookieOptions() {
  return {
    httpOnly: true, // not readable by JavaScript, which protects against XSS token theft
    secure: config.isProd, // HTTPS only in production
    sameSite: 'lax',
    maxAge: config.jwtExpiresDays * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

function issueSession(res, user) {
  const token = jwt.sign({ sub: user._id.toString(), v: user.tokenVersion || 0 }, config.jwtSecret, {
    expiresIn: `${config.jwtExpiresDays}d`,
  });
  res.cookie(COOKIE, token, cookieOptions());
}

function clearSession(res) {
  res.clearCookie(COOKIE, { ...cookieOptions(), maxAge: undefined });
}

// Loads req.user if a valid session cookie is present. Never fails the request.
async function loadUser(req, _res, next) {
  const token = req.cookies && req.cookies[COOKIE];
  if (!token) return next();
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.sub);
    if (user && !user.blocked && (user.tokenVersion || 0) === payload.v) req.user = user;
  } catch {
    /* invalid or expired token: treat as logged out */
  }
  next();
}

function requireUser(req, _res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

function requireAdmin(req, _res, next) {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== 'admin') return next(forbidden('Admins only.'));
  next();
}

module.exports = { issueSession, clearSession, loadUser, requireUser, requireAdmin, COOKIE };
