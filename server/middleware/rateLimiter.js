const rateLimit = require('express-rate-limit');

function jsonLimiterError(message) {
  return (req, res) => {
    res.status(429).json({
      success: false,
      message,
      code: 'RATE_LIMITED',
    });
  };
}

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: jsonLimiterError('Too many requests from this address. Please try again later.'),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: jsonLimiterError('Too many sign-in attempts. Please wait 15 minutes before trying again.'),
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: jsonLimiterError('Too many registration attempts from this address. Please try again later.'),
});

const recoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: jsonLimiterError('Too many password recovery attempts. Please try again later.'),
});

module.exports = {
  globalLimiter,
  loginLimiter,
  registerLimiter,
  recoveryLimiter,
};
