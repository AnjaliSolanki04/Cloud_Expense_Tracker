/**
 * 404 handler for unmatched routes - forwards a proper ApiError so the
 * response shape matches every other error.
 */
const ApiError = require('../utils/ApiError');

module.exports = (req, res, next) => {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist`));
};
