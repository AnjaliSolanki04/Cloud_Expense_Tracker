/**
 * CloudLedger API - process entry point.
 *
 * Responsibilities of this file (and nothing else):
 *   1. Load environment variables before any other module reads them.
 *   2. Connect to MongoDB Atlas.
 *   3. Start the HTTP server.
 *   4. Handle process-level failures (unhandled rejections, SIGTERM) so the
 *      platform (Render) can restart the service cleanly.
 *
 * All Express wiring lives in src/app.js so the app can be imported by tests
 * without opening a port.
 */
require('dotenv').config();

const app = require('./src/app');
const { connectDatabase } = require('./src/config/db');
const env = require('./src/config/env');
const logger = require('./src/utils/logger');

let server;

async function bootstrap() {
  // Fail fast: a misconfigured deployment should crash on boot, not at 2 AM
  // when the first request arrives.
  env.assertRequired();

  await connectDatabase();

  server = app.listen(env.PORT, () => {
    logger.info(`CloudLedger API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });
}

bootstrap().catch((err) => {
  logger.error('Fatal startup error', err);
  process.exit(1);
});

// A rejected promise nobody awaited means the app is in an unknown state.
// Log it, close gracefully, and let the platform restart us.
process.on('unhandledRejection', (err) => {
  logger.error('Unhandled promise rejection', err);
  if (server) server.close(() => process.exit(1));
  else process.exit(1);
});

// Render sends SIGTERM on deploys/scale-down; finish in-flight requests first.
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  if (server) server.close(() => process.exit(0));
  else process.exit(0);
});
