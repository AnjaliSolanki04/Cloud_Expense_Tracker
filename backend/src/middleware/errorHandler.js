/**
 * Global error handler - the single exit point for every failure.
 *
 * Known error families are translated into clean HTTP responses; anything
 * unrecognised becomes a generic 500 with NO internal details leaked
 * (stack traces are logged server-side only).
 */
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

module.exports = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  let error = err;

  // --- Translate well-known library errors into operational ApiErrors ---
  if (err.name === 'ValidationError' && err.errors) {
    // Mongoose schema validation
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = ApiError.badRequest('Validation failed', details);
  } else if (err.name === 'CastError') {
    // Malformed ObjectId in a URL param
    error = ApiError.badRequest(`Invalid value for ${err.path}`);
  } else if (err.code === 11000) {
    // MongoDB duplicate key (e.g. email already registered)
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    error = ApiError.conflict(`An account with this ${field} already exists`);
  } else if (err.name === 'MulterError') {
    error =
      err.code === 'LIMIT_FILE_SIZE'
        ? ApiError.badRequest('File too large. Maximum receipt size is 5 MB')
        : ApiError.badRequest(`Upload error: ${err.message}`);
  } else if (err.type === 'entity.parse.failed') {
    // express.json() could not parse the request body.
    error = ApiError.badRequest('Request body is not valid JSON');
  } else if (err.type === 'entity.too.large') {
    error = ApiError.badRequest('Request body is too large');
  } else if (err.name === 'MongooseServerSelectionError' || err.name === 'MongoServerSelectionError') {
    // Covers both the Mongoose wrapper and the raw driver error.
    error = new ApiError(503, 'Database temporarily unavailable, please retry');
  } else if (err.$metadata && err.name) {
    // AWS SDK v3 errors carry $metadata; never expose bucket internals.
    logger.error(`AWS S3 error: ${err.name}`, err);
    error = new ApiError(502, 'Cloud storage is temporarily unavailable, please retry');
  }

  if (!(error instanceof ApiError)) {
    // Unknown/programmer error: log everything, reveal nothing.
    logger.error(`Unhandled error on ${req.method} ${req.originalUrl}`, err);
    error = new ApiError(500, 'Something went wrong on our side. Please try again.');
  }

  const body = {
    success: false,
    message: error.message,
  };
  if (error.errors) body.errors = error.errors;
  if (env.NODE_ENV === 'development' && err.stack) body.stack = err.stack;

  res.status(error.statusCode).json(body);
};
