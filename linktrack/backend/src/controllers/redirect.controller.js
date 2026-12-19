const ShortUrl = require('../models/ShortUrl');
const ClickEvent = require('../models/ClickEvent');
const asyncHandler = require('../utils/asyncHandler');

const SHORT_CODE_FORMAT = /^[A-Za-z0-9_-]{3,30}$/;

function linkNotFound(req, res) {
  const acceptsHtml = (req.get('accept') || '').split(',').some((entry) => {
    const [mediaType, ...parameters] = entry.trim().split(';');
    const quality = parameters.find((parameter) => parameter.trim().startsWith('q='));
    return mediaType.toLowerCase() === 'text/html' && (!quality || Number(quality.slice(2)) > 0);
  });

  if (acceptsHtml) {
    return res.status(404).type('html').send(
      '<!doctype html><html lang="en"><meta charset="utf-8"><title>Link not found</title>' +
        '<body><main><h1>Link not found</h1><p>This short link is unavailable.</p></main></body></html>',
    );
  }

  return res.status(404).json({ success: false, message: 'Link not found' });
}

const redirect = asyncHandler(async (req, res) => {
  const { shortCode } = req.params;
  if (!SHORT_CODE_FORMAT.test(shortCode)) {
    return linkNotFound(req, res);
  }

  const shortUrl = await ShortUrl.findOneAndUpdate(
    { shortCode, isActive: true },
    { $inc: { clickCount: 1 }, $set: { lastClickedAt: new Date() } },
    { new: true, projection: { originalUrl: 1 } },
  );

  if (!shortUrl) {
    return linkNotFound(req, res);
  }

  Promise.resolve()
    .then(() => ClickEvent.create({ shortUrlId: shortUrl._id }))
    .catch((error) => {
      console.error('Click tracking failed:', error.message);
    });

  return res.redirect(302, shortUrl.originalUrl);
});

module.exports = { redirect };
