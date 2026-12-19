const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const env = require("../config/env");

const authenticate = asyncHandler(async (req, res, next) => {
  const authorization = req.get("authorization");
  const tokenMatch = authorization?.match(/^Bearer\s+(\S+)$/i);

  if (!tokenMatch) {
    throw new ApiError(401, "Authentication required");
  }

  const decoded = jwt.verify(tokenMatch[1], env.jwtSecret);
  if (typeof decoded.sub !== "string") {
    throw new ApiError(401, "Invalid authentication token");
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, "Invalid authentication token");
  }

  req.user = user;
  next();
});

module.exports = authenticate;
