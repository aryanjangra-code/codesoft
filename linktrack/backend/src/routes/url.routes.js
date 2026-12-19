const express = require('express');
const { z } = require('zod');
const urlController = require('../controllers/url.controller');
const authenticate = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createUrlLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid resource identifier');

const createBodySchema = z.object({
  originalUrl: z.string().max(2048),
  customAlias: z
    .string()
    .regex(/^[A-Za-z0-9_-]{3,30}$/, 'Alias must be 3-30 letters, numbers, underscores, or hyphens')
    .optional(),
});

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  sortBy: z.enum(['createdAt', 'clickCount', 'lastClickedAt']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const idParamsSchema = z.object({ id: objectIdSchema });
const analyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
});

router.use(authenticate);
router.post('/', createUrlLimiter, validate({ body: createBodySchema }), urlController.create);
router.get('/', validate({ query: listQuerySchema }), urlController.list);
router.get(
  '/:id/analytics',
  validate({ params: idParamsSchema, query: analyticsQuerySchema }),
  urlController.analytics,
);
router.get('/:id', validate({ params: idParamsSchema }), urlController.getById);
router.delete('/:id', validate({ params: idParamsSchema }), urlController.remove);

module.exports = router;
