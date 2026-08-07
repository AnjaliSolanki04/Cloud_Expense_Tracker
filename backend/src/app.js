/**
 * Express application assembly.
 *
 * Middleware order matters and is deliberate:
 *   security headers -> CORS -> logging -> body parsing -> rate limiting
 *   -> routes -> 404 -> global error handler
 *
 * The error handler MUST be registered last: Express identifies it by its
 * 4-argument signature and only reaches it via next(err).
 */
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const env = require('./config/env');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimiter');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Behind Render's proxy the client IP arrives in X-Forwarded-For.
// Without this, express-rate-limit would rate-limit the proxy, not users.
app.set('trust proxy', 1);

// Helmet sets ~14 security headers (X-Content-Type-Options, HSTS, a strict
// CSP, etc.). crossOriginResourcePolicy is relaxed so the Vercel-hosted
// frontend may embed receipt images served via presigned S3 URLs.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// Only the configured frontend origin(s) may call the API from a browser.
app.use(
  cors({
    origin: env.CORS_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Request logging: terse in dev, Apache-combined in production.
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// JSON body limit guards against oversized-payload abuse. Receipt uploads
// use multipart/form-data handled by Multer, so 1mb is plenty for JSON.
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Unauthenticated liveness probe used by Render health checks.
app.get('/api/health', (req, res) =>
  res.json({ success: true, message: 'CloudLedger API is healthy', uptime: process.uptime() })
);

// General API rate limit (stricter limits are applied per-route for auth).
app.use('/api', apiLimiter);

// Versioned API surface - lets us ship /api/v2 later without breaking clients.
app.use('/api/v1', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
