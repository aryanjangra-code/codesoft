const net = require('node:net');
const env = require('../config/env');
const ApiError = require('./ApiError');

const MAX_URL_LENGTH = 2048;

function isPrivateIPv4(address) {
  const octets = address.split('.').map(Number);
  const [first, second] = octets;

  return (
    first === 10 ||
    first === 127 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 169 && second === 254)
  );
}

function isBlockedProductionHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');

  if (host === 'localhost' || host.endsWith('.localhost')) {
    return true;
  }

  const mappedIPv4 = host.match(/^::ffff:([a-f\d]{1,4}):([a-f\d]{1,4})$/);
  if (mappedIPv4) {
    const highWord = Number.parseInt(mappedIPv4[1], 16);
    const lowWord = Number.parseInt(mappedIPv4[2], 16);
    const address = [
      highWord >> 8,
      highWord & 255,
      lowWord >> 8,
      lowWord & 255,
    ].join('.');
    return isPrivateIPv4(address);
  }

  const addressType = net.isIP(host);
  if (addressType === 4) {
    return isPrivateIPv4(host);
  }

  if (addressType === 6) {
    return host === '::1';
  }

  return false;
}

function normalizeUrl(value, configuration = env) {
  if (typeof value !== 'string') {
    throw new ApiError(400, 'originalUrl must be a valid URL');
  }

  const trimmedUrl = value.trim();
  if (!trimmedUrl || trimmedUrl.length > MAX_URL_LENGTH) {
    throw new ApiError(400, `URL must be between 1 and ${MAX_URL_LENGTH} characters`);
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(trimmedUrl);
  } catch {
    throw new ApiError(400, 'originalUrl must be a valid URL');
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new ApiError(400, 'Only http and https URLs are allowed');
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new ApiError(400, 'URLs containing credentials are not allowed');
  }

  const baseUrl = new URL(configuration.BASE_URL);
  if (parsedUrl.host === baseUrl.host) {
    throw new ApiError(400, 'URLs pointing to this LinkTrack service are not allowed');
  }

  if (configuration.NODE_ENV === 'production' && isBlockedProductionHost(parsedUrl.hostname)) {
    throw new ApiError(400, 'Local and private network URLs are not allowed');
  }

  parsedUrl.hostname = parsedUrl.hostname.toLowerCase();
  return parsedUrl.toString();
}

module.exports = {
  MAX_URL_LENGTH,
  normalizeUrl,
  isBlockedProductionHost,
};
