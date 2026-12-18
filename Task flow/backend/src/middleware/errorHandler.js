const ApiError = require("../utils/ApiError");
const env = require("../config/env");

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const isApiError = error instanceof ApiError;
  let statusCode = isApiError ? error.statusCode : 500;
  let message = isApiError ? error.message : "Internal server error";
  let errors;

  if (error.code === 11000) {
    statusCode = 409;
    message = "A record with that value already exists";
  } else if (error.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed";
    errors = Object.values(error.errors).map((fieldError) => ({
      field: fieldError.path,
      message: fieldError.message,
    }));
  } else if (error.name === "CastError") {
    statusCode = 400;
    message = "Invalid value";
  } else if (
    error.name === "JsonWebTokenError" ||
    error.name === "TokenExpiredError" ||
    error.name === "NotBeforeError"
  ) {
    statusCode = 401;
    message = "Invalid authentication token";
  } else if (error.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  }

  const response = {
    success: false,
    message: env.nodeEnv !== "production" && !isApiError && statusCode === 500
      ? error.message
      : message,
  };

  if (isApiError && error.errors) {
    errors = error.errors;
  }
  if (errors) {
    response.errors = errors;
  }

  if (env.nodeEnv !== "production" && statusCode === 500) {
    console.error(error);
  }

  return res.status(statusCode).json(response);
}

module.exports = errorHandler;
