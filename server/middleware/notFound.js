const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(ApiError.notFound(`No API route matches ${req.method} ${req.originalUrl}.`, 'ROUTE_NOT_FOUND'));
}

module.exports = notFound;
