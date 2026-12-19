const ApiError = require('../utils/ApiError');

function containsUnsafeMongoKey(value) {
  if (Array.isArray(value)) {
    return value.some(containsUnsafeMongoKey);
  }

  if (value && typeof value === 'object') {
    return Object.entries(value).some(
      ([key, child]) => key.startsWith('$') || key.includes('.') || containsUnsafeMongoKey(child),
    );
  }

  return false;
}

function validate(schemas) {
  return function validateRequest(req, res, next) {
    const requestParts = {
      body: req.body,
      params: req.params,
      query: req.query,
    };

    if (containsUnsafeMongoKey(requestParts)) {
      return next(new ApiError(400, 'Request contains unsupported field names'));
    }

    const validated = {};
    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(requestParts[part]);
      if (!result.success) {
        const errors = result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
        return next(new ApiError(400, 'Request validation failed', errors));
      }

      validated[part] = result.data;
    }

    req.validated = validated;
    return next();
  };
}

module.exports = validate;
