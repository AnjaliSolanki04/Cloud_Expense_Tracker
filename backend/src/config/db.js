/**
 * MongoDB Atlas connection management (Mongoose).
 *
 * Why MongoDB Atlas:
 *  - Fully managed: backups, monitoring, and patching are handled for us.
 *  - Flexible documents fit expenses well (tags, optional receipt metadata).
 *  - Free M0 tier makes the project deployable at zero cost.
 */
const mongoose = require('mongoose');
const env = require('./env');
const logger = require('../utils/logger');

async function connectDatabase() {
  mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
  mongoose.connection.on('error', (err) => logger.error('MongoDB connection error', err));
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));

  await mongoose.connect(env.MONGODB_URI, {
    // Fail after 10s instead of buffering commands forever when Atlas is
    // unreachable - surfaces bad connection strings immediately.
    serverSelectionTimeoutMS: 10000,
  });
}

module.exports = { connectDatabase };
