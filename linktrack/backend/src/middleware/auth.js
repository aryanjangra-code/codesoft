const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function authenticate(req, res, next) {
  const authorization = req.get('authorization');
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Authentication required'));
  }

  try {
    const payload = jwt.verify(authorization.slice(7), env.JWT_SECRET);
    if (!payload.sub) {
      return next(new ApiError(401, 'Invalid or expired authentication token'));
    }

    req.user = { id: payload.sub };
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = authenticate;
