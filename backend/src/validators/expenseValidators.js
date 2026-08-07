/**
 * express-validator chains for expense endpoints.
 * Create/update bodies AND list-query filters are all validated here.
 */
const { body, query, param } = require('express-validator');
const { EXPENSE_CATEGORIES, PAYMENT_METHODS } = require('../constants');

const idParamRule = [param('id').isMongoId().withMessage('Invalid expense id')];

// Shared field rules. `optional` differs between create (required core
// fields) and update (everything optional / partial update).
const coreFields = (isUpdate) => {
  const opt = (chain) => (isUpdate ? chain.optional() : chain);
  return [
    opt(
      body('title')
        .isString()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Title must be 2-100 characters')
    ),
    opt(
      body('amount')
        .isFloat({ min: 0.01, max: 10000000 })
        .withMessage('Amount must be between 0.01 and 10,000,000')
        .toFloat()
    ),
    opt(body('category').isIn(EXPENSE_CATEGORIES).withMessage('Invalid category')),
    opt(body('paymentMethod').isIn(PAYMENT_METHODS).withMessage('Invalid payment method')),
    opt(body('date').isISO8601().withMessage('Date must be ISO-8601 (YYYY-MM-DD)').toDate()),
    body('description').optional().isString().trim().isLength({ max: 500 }),
    body('notes').optional().isString().trim().isLength({ max: 1000 }),
    // Multipart requests (receipt uploads) deliver tags as a JSON string —
    // normalise to an array BEFORE the isArray check runs.
    body('tags')
      .optional()
      .customSanitizer((value) => {
        if (typeof value !== 'string') return value;
        try {
          return JSON.parse(value);
        } catch {
          return value.split(',').map((t) => t.trim()).filter(Boolean);
        }
      })
      .isArray({ max: 10 })
      .withMessage('Tags must be an array of up to 10 items'),
    body('tags.*').optional().isString().trim().isLength({ min: 1, max: 30 }),
  ];
};

const createExpenseRules = coreFields(false);
const updateExpenseRules = [...idParamRule, ...coreFields(true)];

const listExpenseRules = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().isString().trim().isLength({ max: 100 }),
  query('category').optional().isIn(EXPENSE_CATEGORIES),
  query('paymentMethod').optional().isIn(PAYMENT_METHODS),
  query('dateFrom').optional().isISO8601(),
  query('dateTo').optional().isISO8601(),
  query('minAmount').optional().isFloat({ min: 0 }).toFloat(),
  query('maxAmount').optional().isFloat({ min: 0 }).toFloat(),
  query('sortBy').optional().isIn(['date', 'amount', 'title', 'createdAt']),
  query('order').optional().isIn(['asc', 'desc']),
];

// Bulk import commit: an array of reviewed rows, each fully validated with
// the same rules as a single expense.
const importCommitRules = [
  body('expenses')
    .isArray({ min: 1, max: 1000 })
    .withMessage('expenses must be an array of 1-1000 items'),
  body('expenses.*.title').isString().trim().isLength({ min: 2, max: 100 }),
  body('expenses.*.amount').isFloat({ min: 0.01, max: 10000000 }).toFloat(),
  body('expenses.*.category').isIn(EXPENSE_CATEGORIES),
  body('expenses.*.paymentMethod').isIn(PAYMENT_METHODS),
  body('expenses.*.date').isISO8601(),
  body('expenses.*.description').optional().isString().trim().isLength({ max: 500 }),
  body('expenses.*.tags').optional().isArray({ max: 10 }),
  body('expenses.*.tags.*').optional().isString().trim().isLength({ min: 1, max: 30 }),
];

// Bulk delete: an array of expense ids. Capped so one request can't try to
// remove an unbounded number of rows (and S3 objects) at once.
const bulkDeleteRules = [
  body('ids')
    .isArray({ min: 1, max: 200 })
    .withMessage('Select between 1 and 200 expenses to delete'),
  body('ids.*').isMongoId().withMessage('Invalid expense id in selection'),
];

module.exports = {
  idParamRule,
  createExpenseRules,
  updateExpenseRules,
  listExpenseRules,
  importCommitRules,
  bulkDeleteRules,
};
