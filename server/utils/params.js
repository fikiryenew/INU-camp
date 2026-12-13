const ApiError = require('./ApiError');

/** Read a positive integer route parameter, rejecting 0, negatives and text. */
function parseIdParam(value, label = 'identifier') {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw ApiError.badRequest(`The ${label} in the URL is not valid.`);
  }
  return number;
}

module.exports = { parseIdParam };
