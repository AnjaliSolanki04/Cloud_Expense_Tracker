/**
 * express-validator chains for profile endpoints.
 */
const { body, query } = require('express-validator');
const { SUPPORTED_CODES } = require('../services/ratesService');

const updateProfileRules = [
  body('name').optional().isString().trim().isLength({ min: 2, max: 60 }),
  // Restricted to currencies we can actually fetch live rates for, so a
  // user can never select one that would silently display unconverted.
  body('currency')
    .optional()
    .isString()
    .trim()
    .toUpperCase()
    .isIn(SUPPORTED_CODES)
    .withMessage(`Currency must be one of: ${SUPPORTED_CODES.join(', ')}`),
  body('monthlyBudget').optional().isFloat({ min: 0 }).toFloat(),
  body('budgetMode')
    .optional()
    .isIn(['income', 'fixed'])
    .withMessage('budgetMode must be "income" (budget follows monthly earnings) or "fixed"'),
  body('avatarColor')
    .optional()
    .matches(/^#[0-9a-fA-F]{6}$/)
    .withMessage('avatarColor must be a hex colour like #4f46e5'),
];

const activityQueryRules = [query('limit').optional().isInt({ min: 1, max: 50 }).toInt()];

module.exports = { updateProfileRules, activityQueryRules };
