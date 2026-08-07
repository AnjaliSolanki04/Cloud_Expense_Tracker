/**
 * Operational error type used across all layers.
 *
 * "Operational" errors (bad input, missing resource, auth failure) are
 * expected and safe to show to clients. Anything that is NOT an ApiError is
 * treated as a programmer/system error by the global handler and returned
 * as a generic 500 so internals never leak.
 */
class ApiError extends Error {
  /**
   * @param {number} statusCode HTTP status code
   * @param {string} message    Human-readable, client-safe message
   * @param {object[]} [errors] Optional field-level details (validation)
   */
  constructor(statusCode, message, errors = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message, errors) {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, message);
  }

  static forbidden(message = 'You do not have permission to perform this action') {
    return new ApiError(403, message);
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(404, message);
  }

  static conflict(message) {
    return new ApiError(409, message);
  }
}

module.exports = ApiError;
