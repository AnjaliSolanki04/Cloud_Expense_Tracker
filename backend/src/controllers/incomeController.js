/**
 * Income controllers - HTTP adapters over incomeService.
 */
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const incomeService = require('../services/incomeService');
const budgetService = require('../services/budgetService');
const { INCOME_SOURCES } = require('../constants');

module.exports = {
  create: asyncHandler(async (req, res) => {
    const income = await incomeService.create(req.user._id, req.body);
    ApiResponse.created(res, 'Income added', { income });
  }),

  list: asyncHandler(async (req, res) => {
    const { items, total, page, limit, totalPages } = await incomeService.list(
      req.user._id,
      req.query
    );
    ApiResponse.send(res, {
      message: 'Income fetched',
      data: { incomes: items },
      meta: { total, page, limit, totalPages },
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const income = await incomeService.getById(req.user._id, req.params.id);
    ApiResponse.send(res, { message: 'Income fetched', data: { income } });
  }),

  update: asyncHandler(async (req, res) => {
    const income = await incomeService.update(req.user._id, req.params.id, req.body);
    ApiResponse.send(res, { message: 'Income updated', data: { income } });
  }),

  remove: asyncHandler(async (req, res) => {
    await incomeService.remove(req.user._id, req.params.id);
    ApiResponse.send(res, { message: 'Income deleted', data: null });
  }),

  overview: asyncHandler(async (req, res) => {
    const data = await incomeService.overview(req.user._id);
    ApiResponse.send(res, { message: 'Income overview', data });
  }),

  /** Income vs spending for the current month (drives the budget meter). */
  position: asyncHandler(async (req, res) => {
    const position = await budgetService.monthlyPosition(req.user);
    ApiResponse.send(res, { message: 'Monthly position', data: { position } });
  }),

  meta: asyncHandler(async (req, res) => {
    ApiResponse.send(res, { message: 'Income metadata', data: { sources: INCOME_SOURCES } });
  }),
};
