/**
 * express-validator chains for report endpoints.
 */
const { query } = require('express-validator');
const { REPORT_PERIODS } = require('../constants');

const reportQueryRules = [
  query('period').isIn(REPORT_PERIODS).withMessage(`period must be one of: ${REPORT_PERIODS.join(', ')}`),
  query('from').optional().isISO8601().withMessage('from must be ISO-8601'),
  query('to').optional().isISO8601().withMessage('to must be ISO-8601'),
];

const exportQueryRules = [
  ...reportQueryRules,
  query('format').isIn(['csv', 'pdf']).withMessage('format must be csv or pdf'),
];

module.exports = { reportQueryRules, exportQueryRules };
