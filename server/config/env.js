const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

function required(name) {
  const value = process.env[name];
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name, fallback = '') {
  const value = process.env[name];
  return value === undefined || value === null ? fallback : value;
}

function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const allowedMimeTypes = optional(
  'UPLOAD_ALLOWED_MIME_TYPES',
  'image/jpeg,image/png,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
)
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const env = {
  nodeEnv: optional('NODE_ENV', 'development'),
  isProduction: optional('NODE_ENV', 'development') === 'production',
  port: Number(optional('PORT', '5050')),
  apiPrefix: '/api/v1',
  db: {
    host: optional('DB_HOST', '127.0.0.1'),
    port: Number(optional('DB_PORT', '3306')),
    user: optional('DB_USER', 'root'),
    password: optional('DB_PASSWORD', ''),
    database: optional('DB_NAME', 'inu_campserve'),
    connectionLimit: numberFromEnv('DB_CONNECTION_LIMIT', 10),
  },
  jwt: {
    secret: required('JWT_SECRET'),
    expiresIn: optional('JWT_EXPIRES_IN', '8h'),
    issuer: optional('JWT_ISSUER', 'inu-campserve'),
    audience: optional('JWT_AUDIENCE', 'inu-campserve-web'),
  },
  bcryptRounds: numberFromEnv('BCRYPT_ROUNDS', 12),
  login: {
    maxAttempts: numberFromEnv('MAX_LOGIN_ATTEMPTS', 5),
    lockMinutes: numberFromEnv('LOGIN_LOCK_MINUTES', 15),
  },
  resetTokenExpiresMinutes: numberFromEnv('RESET_TOKEN_EXPIRES_MINUTES', 30),
  devReturnResetToken: optional('DEV_RETURN_RESET_TOKEN', 'false') === 'true',
  corsOrigins: optional('CORS_ORIGINS', 'http://localhost:5173')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
  upload: {
    dir: path.resolve(__dirname, '..', optional('UPLOAD_DIR', 'uploads/evidence')),
    maxSizeBytes: numberFromEnv('UPLOAD_MAX_SIZE_MB', 5) * 1024 * 1024,
    allowedMimeTypes,
  },
};

if (env.jwt.secret.length < 32) {
  throw new Error('JWT_SECRET must contain at least 32 characters.');
}

if (Number.isNaN(env.port) || env.port <= 0) {
  throw new Error('PORT must be a positive number.');
}

module.exports = env;
