const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Convert express-validator findings into the standard 422 response.
 * Validators themselves live with the route definitions.
 */
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array({ onlyFirstError: true }).map((error) => ({
    field: error.path,
    message: error.msg,
  }));

  return next(ApiError.unprocessable('Please correct the highlighted fields.', errors));
}

module.exports = validate;
