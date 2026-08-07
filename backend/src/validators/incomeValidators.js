/**
 * express-validator chains for income endpoints.
 */
const { body, query, param } = require('express-validator');
const { INCOME_SOURCES } = require('../constants');

const idParamRule = [param('id').isMongoId().withMessage('Invalid income id')];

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
        .isFloat({ min: 0.01, max: 100000000 })
        .withMessage('Amount must be between 0.01 and 100,000,000')
        .toFloat()
    ),
    opt(body('source').isIn(INCOME_SOURCES).withMessage('Invalid income source')),
    opt(body('date').isISO8601().withMessage('Date must be ISO-8601 (YYYY-MM-DD)').toDate()),
    body('description').optional().isString().trim().isLength({ max: 500 }),
    body('notes').optional().isString().trim().isLength({ max: 1000 }),
  ];
};

const createIncomeRules = coreFields(false);
const updateIncomeRules = [...idParamRule, ...coreFields(true)];

const listIncomeRules = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().isString().trim().isLength({ max: 100 }),
  query('source').optional().isIn(INCOME_SOURCES),
  query('dateFrom').optional().isISO8601(),
  query('dateTo').optional().isISO8601(),
  query('minAmount').optional().isFloat({ min: 0 }).toFloat(),
  query('maxAmount').optional().isFloat({ min: 0 }).toFloat(),
  query('sortBy').optional().isIn(['date', 'amount', 'title', 'createdAt']),
  query('order').optional().isIn(['asc', 'desc']),
];

module.exports = { idParamRule, createIncomeRules, updateIncomeRules, listIncomeRules };
