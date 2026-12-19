const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const ClickEvent = require('../models/ClickEvent');
const ShortUrl = require('../models/ShortUrl');
const shortCodeService = require('./shortCode.service');

const RESERVED_ALIASES = new Set([
  'api',
  'health',
  'admin',
  'login',
  'register',
  'static',
  'assets',
  'favicon.ico',
]);
const GENERATED_CODE_ATTEMPTS = 5;

function isShortCodeDuplicate(error) {
  return error.code === 11000 && error.keyPattern?.shortCode === 1;
}

function shortUrlToResponse(shortUrl) {
  return {
    id: shortUrl.id,
    originalUrl: shortUrl.originalUrl,
    shortCode: shortUrl.shortCode,
    shortUrl: `${env.BASE_URL.replace(/\/+$/, '')}/${shortUrl.shortCode}`,
    clickCount: shortUrl.clickCount,
    createdAt: shortUrl.createdAt,
    isActive: shortUrl.isActive,
  };
}

async function createShortUrl({ userId, originalUrl, customAlias }) {
  if (customAlias) {
    if (RESERVED_ALIASES.has(customAlias.toLowerCase())) {
      throw new ApiError(400, 'This custom alias is reserved');
    }

    const aliasExists = await ShortUrl.exists({ shortCode: customAlias });
    if (aliasExists) {
      throw new ApiError(409, 'This custom alias is already taken');
    }

    try {
      const shortUrl = await ShortUrl.create({
        userId,
        originalUrl,
        shortCode: customAlias,
      });
      return shortUrlToResponse(shortUrl);
    } catch (error) {
      if (isShortCodeDuplicate(error)) {
        throw new ApiError(409, 'This custom alias is already taken');
      }
      throw error;
    }
  }

  for (let attempt = 0; attempt < GENERATED_CODE_ATTEMPTS; attempt += 1) {
    try {
      const shortUrl = await ShortUrl.create({
        userId,
        originalUrl,
        shortCode: shortCodeService.generateShortCode(),
      });
      return shortUrlToResponse(shortUrl);
    } catch (error) {
      if (!isShortCodeDuplicate(error)) {
        throw error;
      }
    }
  }

  throw new ApiError(500, 'Unable to generate a unique short code');
}

function buildSearchFilter(search) {
  if (!search) {
    return {};
  }

  const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const expression = new RegExp(escapedSearch, 'i');
  return {
    $or: [{ originalUrl: expression }, { shortCode: expression }],
  };
}

async function listShortUrls({ userId, search, sortBy, order, page, limit }) {
  const filter = { userId, ...buildSearchFilter(search) };
  const [documents, totalItems] = await Promise.all([
    ShortUrl.find(filter)
      .sort({ [sortBy]: order === 'asc' ? 1 : -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ShortUrl.countDocuments(filter),
  ]);

  return {
    data: documents.map(shortUrlToResponse),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
    },
  };
}

async function getOwnedShortUrl(userId, shortUrlId) {
  const shortUrl = await ShortUrl.findOne({ _id: shortUrlId, userId });
  if (!shortUrl) {
    throw new ApiError(404, 'Link not found');
  }
  return shortUrl;
}

async function deleteShortUrl(userId, shortUrlId) {
  const deletedLink = await ShortUrl.findOneAndDelete({ _id: shortUrlId, userId });
  if (!deletedLink) {
    throw new ApiError(404, 'Link not found');
  }

  await ClickEvent.deleteMany({ shortUrlId: deletedLink._id });
}

module.exports = {
  createShortUrl,
  listShortUrls,
  getOwnedShortUrl,
  deleteShortUrl,
  shortUrlToResponse,
  RESERVED_ALIASES,
};
