/**
 * express-validator chains for autopay endpoints.
 *
 * Type-specific requirements (category for expenses, source for income) are
 * enforced in autopayService.create, since they depend on another field's
 * value rather than being unconditional.
 */
const { body, param } = require('express-validator');
const {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  INCOME_SOURCES,
  AUTOPAY_FREQUENCIES,
  AUTOPAY_TYPES,
} = require('../constants');

const idParamRule = [param('id').isMongoId().withMessage('Invalid autopay id')];

const pendingParamRules = [
  ...idParamRule,
  param('pendingId').isMongoId().withMessage('Invalid pending payment id'),
];

const createAutopayRules = [
  body('title').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Title must be 2-100 characters'),
  body('amount').isFloat({ min: 0.01, max: 100000000 }).withMessage('Enter a valid amount').toFloat(),
  body('type').optional().isIn(AUTOPAY_TYPES).withMessage('Type must be expense or income'),
  body('frequency').isIn(AUTOPAY_FREQUENCIES).withMessage('Invalid frequency'),
  body('nextRunDate').isISO8601().withMessage('Start date must be ISO-8601').toDate(),
  body('endDate').optional({ nullable: true, checkFalsy: true }).isISO8601().toDate(),
  body('category').optional().isIn(EXPENSE_CATEGORIES).withMessage('Invalid category'),
  body('paymentMethod').optional().isIn(PAYMENT_METHODS).withMessage('Invalid payment method'),
  body('source').optional().isIn(INCOME_SOURCES).withMessage('Invalid income source'),
  body('autoConfirm').optional().isBoolean().toBoolean(),
  body('notes').optional().isString().trim().isLength({ max: 500 }),
];

const updateAutopayRules = [
  ...idParamRule,
  body('title').optional().isString().trim().isLength({ min: 2, max: 100 }),
  body('amount').optional().isFloat({ min: 0.01, max: 100000000 }).toFloat(),
  body('frequency').optional().isIn(AUTOPAY_FREQUENCIES),
  body('nextRunDate').optional().isISO8601().toDate(),
  body('endDate').optional({ nullable: true, checkFalsy: true }).isISO8601().toDate(),
  body('category').optional().isIn(EXPENSE_CATEGORIES),
  body('paymentMethod').optional().isIn(PAYMENT_METHODS),
  body('source').optional().isIn(INCOME_SOURCES),
  body('autoConfirm').optional().isBoolean().toBoolean(),
  body('active').optional().isBoolean().toBoolean(),
  body('notes').optional().isString().trim().isLength({ max: 500 }),
];

// Confirming may correct the amount (variable bills like electricity).
const confirmRules = [
  ...pendingParamRules,
  body('amount').optional().isFloat({ min: 0.01, max: 100000000 }).toFloat(),
];

module.exports = {
  idParamRule,
  pendingParamRules,
  createAutopayRules,
  updateAutopayRules,
  confirmRules,
};
