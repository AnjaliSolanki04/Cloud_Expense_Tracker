/**
 * Expense controllers - HTTP adapters over expenseService.
 */
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const expenseService = require('../services/expenseService');
const importService = require('../services/importService');
const ocrService = require('../services/ocrService');
const autopayService = require('../services/autopayService');
const budgetService = require('../services/budgetService');
const incomeRepository = require('../repositories/incomeRepository');
const activityRepository = require('../repositories/activityRepository');
const ApiError = require('../utils/ApiError');
const { EXPENSE_CATEGORIES, PAYMENT_METHODS } = require('../constants');

module.exports = {
  create: asyncHandler(async (req, res) => {
    // Multer has already parsed multipart bodies; req.file is the receipt
    // (optional), req.body holds the fields. Tags may arrive as a JSON
    // string in multipart requests - normalise here.
    if (typeof req.body.tags === 'string' && req.body.tags.trim()) {
      try {
        req.body.tags = JSON.parse(req.body.tags);
      } catch {
        req.body.tags = req.body.tags.split(',').map((t) => t.trim()).filter(Boolean);
      }
    }
    const expense = await expenseService.create(req.user._id, req.body, req.file);
    ApiResponse.created(res, 'Expense created', { expense });
  }),

  list: asyncHandler(async (req, res) => {
    const { items, total, page, limit, totalPages } = await expenseService.list(
      req.user._id,
      req.query
    );
    ApiResponse.send(res, {
      message: 'Expenses fetched',
      data: { expenses: items },
      meta: { total, page, limit, totalPages },
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const expense = await expenseService.getById(req.user._id, req.params.id);
    ApiResponse.send(res, { message: 'Expense fetched', data: { expense } });
  }),

  update: asyncHandler(async (req, res) => {
    const expense = await expenseService.update(req.user._id, req.params.id, req.body);
    ApiResponse.send(res, { message: 'Expense updated', data: { expense } });
  }),

  remove: asyncHandler(async (req, res) => {
    await expenseService.remove(req.user._id, req.params.id);
    ApiResponse.send(res, { message: 'Expense deleted', data: null });
  }),

  // Delete a multi-select of expenses in one request.
  removeMany: asyncHandler(async (req, res) => {
    const { deleted } = await expenseService.removeMany(req.user._id, req.body.ids);
    ApiResponse.send(res, {
      message: `${deleted} expense${deleted === 1 ? '' : 's'} deleted`,
      data: { deleted },
    });
  }),

  attachReceipt: asyncHandler(async (req, res) => {
    const expense = await expenseService.attachReceipt(req.user._id, req.params.id, req.file);
    ApiResponse.send(res, { message: 'Receipt uploaded', data: { expense } });
  }),

  removeReceipt: asyncHandler(async (req, res) => {
    const expense = await expenseService.removeReceipt(req.user._id, req.params.id);
    ApiResponse.send(res, { message: 'Receipt deleted', data: { expense } });
  }),

  // OCR a photo/PDF of a bill into suggested expense fields (no DB write).
  scanReceipt: asyncHandler(async (req, res) => {
    if (!req.file) {
      throw ApiError.badRequest('No image provided (field name: "receipt")');
    }
    const suggestion = await ocrService.scanReceipt(req.file);
    await activityRepository.record(req.user._id, 'RECEIPT_SCANNED');
    ApiResponse.send(res, { message: 'Receipt scanned', data: { suggestion } });
  }),

  dashboard: asyncHandler(async (req, res) => {
    // Settle any due autopays first so the dashboard totals include them.
    await autopayService.processDue(req.user._id);

    const [data, position, incomeTrend, recentIncome, pendingAutopays, lifetimeIncome] =
      await Promise.all([
        expenseService.dashboard(req.user._id),
        budgetService.monthlyPosition(req.user),
        incomeRepository.monthlyTrend(req.user._id, 6),
        incomeRepository.findRecent(req.user._id, 5),
        autopayService.pendingApprovals(req.user._id),
        incomeRepository.totalAllTime(req.user._id),
      ]);

    // All-time position: what you've earned minus what you've spent, ever.
    const lifetime = {
      income: lifetimeIncome.total,
      incomeCount: lifetimeIncome.count,
      spent: data.summary.totalSpent,
      saved: Math.round((lifetimeIncome.total - data.summary.totalSpent) * 100) / 100,
    };

    ApiResponse.send(res, {
      message: 'Dashboard data',
      data: {
        ...data,
        position,
        lifetime,
        incomeTrend,
        recentIncome: recentIncome.map((doc) => doc.toJSON()),
        pendingAutopays,
      },
    });
  }),

  // Parse an uploaded CSV bank statement into suggested expenses (no DB write).
  importPreview: asyncHandler(async (req, res) => {
    if (!req.file) {
      throw ApiError.badRequest('No statement file provided (field name: "statement")');
    }
    const result = await importService.parseStatement(req.file);
    ApiResponse.send(res, {
      message: `Found ${result.transactions.length} debit transactions`,
      data: result,
    });
  }),

  // Bulk-insert the reviewed rows.
  importCommit: asyncHandler(async (req, res) => {
    const { imported } = await importService.commit(req.user._id, req.body.expenses);
    ApiResponse.created(res, `Imported ${imported} expenses`, { imported });
  }),

  // Static metadata for dropdowns - keeps frontend and backend enums in sync.
  meta: asyncHandler(async (req, res) => {
    ApiResponse.send(res, {
      message: 'Expense metadata',
      data: { categories: EXPENSE_CATEGORIES, paymentMethods: PAYMENT_METHODS },
    });
  }),
};
