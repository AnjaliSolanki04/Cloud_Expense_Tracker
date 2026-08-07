/**
 * Bridges express-validator chains into our error pipeline.
 *
 * Usage in routes:  router.post('/', createExpenseRules, validate, handler)
 * If any rule failed, the request never reaches the controller.
 */
const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

module.exports = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array({ onlyFirstError: true }).map((e) => ({
    field: e.path,
    message: e.msg,
  }));

  next(ApiError.badRequest('Validation failed', errors));
};
