const rateLimit = require('express-rate-limit');
const env = require('../config/env');

function createLimiter({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit: env.NODE_ENV === 'test' ? 1000 : limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler(req, res) {
      res.status(429).json({ success: false, message });
    },
  });
}

const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Too many authentication attempts. Try again later.',
});

const createUrlLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Too many links created. Try again later.',
});

const redirectLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: 'Too many redirects. Try again later.',
});

module.exports = { authLimiter, createUrlLimiter, redirectLimiter };
