const router = require('express').Router();
const Message = require('../models/Message');
const { validate, schemas } = require('../middleware/validate');
const { limiters } = require('../middleware/security');
const { ah } = require('../lib/errors');

router.post(
  '/contact',
  limiters.forms,
  validate(schemas.contact),
  ah(async (req, res) => {
    await Message.create({ ...req.body, phone: req.body.phone || undefined });
    res.status(201).json({ ok: true, message: 'Thanks, we will get back to you soon.' });
  })
);

module.exports = router;
