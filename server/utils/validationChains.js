const { body } = require('express-validator');

/**
 * Accept an integer from JSON (number) or multipart/query (numeric string) and
 * normalise it to a number before the controller runs.
 */
function positiveIntBody(field, message, { optional = false } = {}) {
  const chain = optional ? body(field).optional({ values: 'null' }) : body(field);
  return chain
    .custom((value) => {
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(message);
      }
      return true;
    })
    .customSanitizer((value) => Number(value));
}

/** Accept JSON booleans and the strings "true"/"false" from form or query data. */
function booleanBody(field, { required = false, message = 'Value must be true or false.' } = {}) {
  const chain = required ? body(field).exists() : body(field).optional();
  return chain
    .custom((value) => typeof value === 'boolean' || value === 'true' || value === 'false')
    .withMessage(message)
    .customSanitizer((value) => value === true || value === 'true');
}

module.exports = {
  positiveIntBody,
  booleanBody,
};
