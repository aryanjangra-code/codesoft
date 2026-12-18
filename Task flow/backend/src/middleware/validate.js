const ApiError = require("../utils/ApiError");

function containsUnsafeKey(value) {
  if (!value || typeof value !== "object") {
    return false;
  }

  return Object.entries(value).some(
    ([key, child]) =>
      key.startsWith("$") || key.includes(".") || containsUnsafeKey(child)
  );
}

function rejectUnsafeKeys(req, res, next) {
  if (containsUnsafeKey(req.body) || containsUnsafeKey(req.query)) {
    return next(new ApiError(400, "Request contains an unsafe field name"));
  }

  return next();
}

function validate(schemas) {
  return function validateRequest(req, res, next) {
    const validated = {};

    for (const [location, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[location]);
      if (!result.success) {
        const errors = result.error.issues.map((issue) => ({
          field: issue.path.join(".") || location,
          message: issue.message,
        }));

        return next(new ApiError(400, "Invalid request data", errors));
      }

      validated[location] = result.data;
    }

    req.validated = validated;
    return next();
  };
}

module.exports = { rejectUnsafeKeys, validate };
