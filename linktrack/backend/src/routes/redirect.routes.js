const express = require('express');
const { redirectLimiter } = require('../middleware/rateLimiter');
const redirectController = require('../controllers/redirect.controller');

const router = express.Router();
router.get('/:shortCode', redirectLimiter, redirectController.redirect);

module.exports = router;
