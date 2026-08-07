/**
 * Wraps async route handlers so rejected promises reach the global error
 * handler via next(err) instead of crashing the process. Removes the need
 * for try/catch boilerplate in every controller method.
 */
module.exports = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
