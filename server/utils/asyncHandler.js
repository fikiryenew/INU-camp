/**
 * Wrap an async Express handler so rejected promises are forwarded to the
 * central error handler instead of hanging the request.
 */
module.exports = function asyncHandler(handler) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
};
