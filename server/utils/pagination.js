const ApiError = require('./ApiError');

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 10;

/**
 * Parse and clamp pagination and sorting query values.
 * Sorting is always taken from a server-side whitelist.
 */
function getPagination(query = {}, options = {}) {
  const allowedSort = options.allowedSort || ['created_at'];
  const defaultSort = options.defaultSort || allowedSort[0];
  const defaultLimit = options.defaultLimit || DEFAULT_LIMIT;

  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  const offset = (page - 1) * limit;

  const requestedSort = String(query.sortBy || defaultSort);
  const sortBy = allowedSort.includes(requestedSort) ? requestedSort : defaultSort;
  const order = String(query.order || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  return { page, limit, offset, sortBy, order };
}

function paginationMeta(total, page, limit) {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, (character) => `\\${character}`);
}

function requirePositiveInt(value, fieldName, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw ApiError.badRequest(`${fieldName} must be an integer between ${min} and ${max}.`);
  }
  return number;
}

function parseDateRange(query = {}) {
  const from = query.from || query.dateFrom || null;
  const to = query.to || query.dateTo || null;
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (from && !datePattern.test(from)) {
    throw ApiError.badRequest('The start date must use the YYYY-MM-DD format.');
  }
  if (to && !datePattern.test(to)) {
    throw ApiError.badRequest('The end date must use the YYYY-MM-DD format.');
  }
  if (from && to && from > to) {
    throw ApiError.badRequest('The start date must not be later than the end date.');
  }
  return { from, to };
}

module.exports = {
  getPagination,
  paginationMeta,
  escapeLike,
  requirePositiveInt,
  parseDateRange,
};
