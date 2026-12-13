/**
 * Consistent JSON envelope used by every endpoint.
 *
 * Success: { success: true, message, data, meta? }
 * Error:   { success: false, message, code, errors? }
 */
function success(res, data = null, message = 'OK', statusCode = 200, meta = undefined) {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

function created(res, data = null, message = 'Created successfully.', meta = undefined) {
  return success(res, data, message, 201, meta);
}

module.exports = {
  success,
  created,
};
