const bcrypt = require('bcrypt');
const env = require('../config/env');

async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, env.bcryptRounds);
}

async function verifyPassword(plainPassword, passwordHash) {
  if (!passwordHash) {
    return false;
  }
  return bcrypt.compare(plainPassword, passwordHash);
}

/**
 * Basic password policy: 8-72 characters (bcrypt's limit is 72 bytes) and a
 * mixture of letters and numbers. The same rule is applied by route validation.
 */
function validatePasswordStrength(password) {
  if (typeof password !== 'string') {
    return 'Password is required.';
  }
  if (password.length < 8 || password.length > 72) {
    return 'Password must contain between 8 and 72 characters.';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}

module.exports = {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
};
