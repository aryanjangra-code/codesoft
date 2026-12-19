const asyncHandler = require('../utils/asyncHandler');
const { normalizeUrl } = require('../utils/urlValidator');
const analyticsService = require('../services/analytics.service');
const urlService = require('../services/url.service');

const create = asyncHandler(async (req, res) => {
  const { originalUrl, customAlias } = req.validated.body;
  const normalizedUrl = normalizeUrl(originalUrl);
  const shortUrl = await urlService.createShortUrl({
    userId: req.user.id,
    originalUrl: normalizedUrl,
    customAlias,
  });

  res.status(201).json({ success: true, data: shortUrl });
});

const list = asyncHandler(async (req, res) => {
  const result = await urlService.listShortUrls({
    userId: req.user.id,
    ...req.validated.query,
  });
  res.status(200).json({ success: true, ...result });
});

const getById = asyncHandler(async (req, res) => {
  const shortUrl = await urlService.getOwnedShortUrl(req.user.id, req.validated.params.id);
  res.status(200).json({
    success: true,
    data: urlService.shortUrlToResponse(shortUrl),
  });
});

const remove = asyncHandler(async (req, res) => {
  await urlService.deleteShortUrl(req.user.id, req.validated.params.id);
  res.status(200).json({ success: true, message: 'Link deleted successfully' });
});

const analytics = asyncHandler(async (req, res) => {
  const shortUrl = await urlService.getOwnedShortUrl(req.user.id, req.validated.params.id);
  const data = await analyticsService.getAnalytics(shortUrl, req.validated.query.days);
  res.status(200).json({ success: true, data });
});

module.exports = { create, list, getById, remove, analytics };
