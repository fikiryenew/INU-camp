const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { testConnection, closePool } = require('./config/database');
const routes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { globalLimiter } = require('./middleware/rateLimiter');
const { ensureUploadDirectory } = require('./utils/file');
const ApiError = require('./utils/ApiError');

ensureUploadDirectory();

const app = express();
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: env.isProduction ? undefined : false,
  })
);

app.use(
  cors({
    origin(origin, callback) {
      // Same-origin/server-to-server requests have no Origin header.
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(ApiError.forbidden(`Origin ${origin} is not allowed by the API CORS policy.`, 'CORS_DENIED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],

    maxAge: 86400,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(morgan(env.isProduction ? 'combined' : 'dev'));
app.use(globalLimiter);

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'INU CampServe API',
    data: {
      name: 'INU CampServe - Campus Services Request Management System',
      institution: 'Injibara University',
      apiPrefix: env.apiPrefix,
      documentation: 'See README.md in the server folder.',
    },
  });
});

app.get('/health', async (req, res) => {
  try {
    await testConnection();
    res.json({
      success: true,
      message: 'API and database are available.',
      data: { status: 'ok', database: 'connected', uptimeSeconds: Math.round(process.uptime()) },
    });
  } catch {
    res.status(503).json({
      success: false,
      message: 'The API is running but the database is unavailable.',
      code: 'DATABASE_UNAVAILABLE',
    });
  }
});

app.use(env.apiPrefix, routes);

app.use(notFound);
app.use(errorHandler);

async function start() {
  await testConnection();
  console.log('Database connection established.');

  const server = app.listen(env.port, () => {
    console.log(`INU CampServe API listening on http://localhost:${env.port}${env.apiPrefix}`);
    console.log(`Environment: ${env.nodeEnv}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      try {
        await closePool();
      } finally {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Unable to start the API:', error.message);
    process.exitCode = 1;
  });
}

module.exports = app;
