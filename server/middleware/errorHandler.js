const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { removeFileQuietly } = require('../utils/file');

function cleanupUploadedFile(req) {
  if (req.file && req.file.path) {
    removeFileQuietly(req.file.path);
  }
}

/**
 * Single error boundary for the whole API. Operational errors are returned
 * with their safe message; unexpected errors never reveal SQL or stack data.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  cleanupUploadedFile(req);

  let statusCode = 500;
  let message = 'An unexpected error occurred.';
  let code = 'INTERNAL_ERROR';
  let details = null;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.code || 'REQUEST_ERROR';
    details = error.details;
  } else if (error instanceof multer.MulterError) {
    statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message =
      error.code === 'LIMIT_FILE_SIZE'
        ? `The evidence file is too large. The maximum size is ${Math.round(
            env.upload.maxSizeBytes / (1024 * 1024)
          )} MB.`
        : 'The file upload could not be processed.';
    code = error.code;
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'The request body is not valid JSON.';
    code = 'INVALID_JSON';
  } else if (error.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'A record with the same identifying value already exists.';
    code = 'DUPLICATE_RECORD';
  } else if (error.code === 'ER_ROW_IS_REFERENCED_2') {
    statusCode = 409;
    message = 'This record is still referenced by other records and cannot be removed.';
    code = 'RECORD_IN_USE';
  } else if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    statusCode = 400;
    message = 'A referenced record does not exist.';
    code = 'INVALID_REFERENCE';
  } else if (error.code === 'ECONNREFUSED' || error.code === 'ER_ACCESS_DENIED_ERROR') {
    statusCode = 503;
    message = 'The database is currently unavailable.';
    code = 'DATABASE_UNAVAILABLE';
  } else if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'The authentication token is invalid or expired.';
    code = 'INVALID_TOKEN';
  }

  if (statusCode >= 500) {
    // Keep server-side diagnostics out of the response but available in logs.
    // eslint-disable-next-line no-console
    console.error(`[${req.method} ${req.originalUrl}]`, error);
  }

  if (res.headersSent) {
    return next(error);
  }

  const response = {
    success: false,
    message,
    code,
  };

  if (details) {
    response.errors = details;
  }

  if (!env.isProduction && statusCode >= 500) {
    response.stack = error.stack;
  }

  return res.status(statusCode).json(response);
}

module.exports = errorHandler;
