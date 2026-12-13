const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('./ApiError');

function signAccessToken(user) {
  const jwtId = crypto.randomUUID();
  const token = jwt.sign(
    {
      sub: String(user.id),
      role: user.roleName,
      name: user.fullName,
      universityId: user.universityId,
      ver: user.tokenVersion,
    },
    env.jwt.secret,
    {
      expiresIn: env.jwt.expiresIn,
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
      jwtid: jwtId,
    }
  );

  const decoded = jwt.decode(token);
  return {
    token,
    jwtId,
    expiresAt: new Date(decoded.exp * 1000).toISOString(),
    expiresInSeconds: decoded.exp - decoded.iat,
  };
}

function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.jwt.secret, {
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Your session has expired. Please sign in again.', 'SESSION_EXPIRED');
    }
    throw ApiError.unauthorized('The authentication token is invalid.', 'INVALID_TOKEN');
  }
}

/** Extract a bearer token without trusting any other header format. */
function readBearerToken(headerValue) {
  if (!headerValue || typeof headerValue !== 'string') {
    return null;
  }
  const [scheme, token] = headerValue.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }
  return token.trim();
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  readBearerToken,
};
