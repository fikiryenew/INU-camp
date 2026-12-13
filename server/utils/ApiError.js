/**
 * Operational error that can safely be returned to API clients.
 * Anything that is not an ApiError is treated as an unexpected server error.
 */
class ApiError extends Error {
  constructor(statusCode, message, details = null, code = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Invalid request.', details = null, code = 'BAD_REQUEST') {
    return new ApiError(400, message, details, code);
  }

  static unauthorized(message = 'Authentication is required.', code = 'UNAUTHORIZED') {
    return new ApiError(401, message, null, code);
  }

  static forbidden(message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') {
    return new ApiError(403, message, null, code);
  }

  static notFound(message = 'The requested resource was not found.', code = 'NOT_FOUND') {
    return new ApiError(404, message, null, code);
  }

  static conflict(message = 'The request conflicts with the current state.', details = null, code = 'CONFLICT') {
    return new ApiError(409, message, details, code);
  }

  static unprocessable(message = 'Validation failed.', details = null, code = 'VALIDATION_ERROR') {
    return new ApiError(422, message, details, code);
  }

  static tooManyRequests(message = 'Too many requests. Please try again later.', code = 'RATE_LIMITED') {
    return new ApiError(429, message, null, code);
  }

  static internal(message = 'An unexpected error occurred.', code = 'INTERNAL_ERROR') {
    return new ApiError(500, message, null, code);
  }

  static serviceUnavailable(message = 'A dependent service is unavailable.', code = 'SERVICE_UNAVAILABLE') {
    return new ApiError(503, message, null, code);
  }
}

module.exports = ApiError;
