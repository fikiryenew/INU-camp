const ApiError = require('../utils/ApiError');
const { readBearerToken, verifyAccessToken } = require('../utils/jwt');
const userModel = require('../models/userModel');
const tokenModel = require('../models/tokenModel');

/**
 * Verify the bearer token, then load the current account from the database.
 * Role and account status are always read from the database so a role change,
 * deactivation or password change takes effect immediately.
 */
async function authenticate(req, res, next) {
  try {
    const token = readBearerToken(req.headers.authorization);
    if (!token) {
      throw ApiError.unauthorized('Authentication is required. Provide a Bearer token.');
    }

    const payload = verifyAccessToken(token);

    if (payload.jti && (await tokenModel.isRevoked(payload.jti))) {
      throw ApiError.unauthorized('This session has already been signed out.', 'SESSION_REVOKED');
    }

    const user = await userModel.findById(payload.sub);
    if (!user) {
      throw ApiError.unauthorized('The account linked to this session no longer exists.', 'ACCOUNT_NOT_FOUND');
    }
    if (user.status !== 'active') {
      throw ApiError.unauthorized('This account is inactive. Contact the system administrator.', 'ACCOUNT_INACTIVE');
    }
    if (Number(payload.ver) !== Number(user.tokenVersion)) {
      throw ApiError.unauthorized(
        'This session is no longer valid. Please sign in again.',
        'SESSION_INVALIDATED'
      );
    }

    req.user = user;
    req.auth = {
      jti: payload.jti,
      payload,
      expiresAt: new Date(payload.exp * 1000),
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

/** Require one of the listed role names. */
function authorize(...allowedRoles) {
  const roles = allowedRoles.flat();
  return function roleGuard(req, res, next) {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }
    if (!roles.includes(req.user.roleName)) {
      return next(ApiError.forbidden('Your role does not permit this action.', 'ROLE_NOT_PERMITTED'));
    }
    return next();
  };
}

/** Allow the authenticated account itself, or one of the listed roles. */
function authorizeSelfOr(...allowedRoles) {
  const roles = allowedRoles.flat();
  return function selfOrRoleGuard(req, res, next) {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }
    if (String(req.user.id) === String(req.params.id) || roles.includes(req.user.roleName)) {
      return next();
    }
    return next(ApiError.forbidden('Your role does not permit this action.', 'ROLE_NOT_PERMITTED'));
  };
}

module.exports = {
  authenticate,
  authorize,
  authorizeSelfOr,
};
