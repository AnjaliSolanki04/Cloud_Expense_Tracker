/**
 * Autopay controllers.
 */
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const autopayService = require('../services/autopayService');
const {
  AUTOPAY_FREQUENCIES,
  AUTOPAY_TYPES,
  INCOME_SOURCES,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
} = require('../constants');

module.exports = {
  create: asyncHandler(async (req, res) => {
    const autopay = await autopayService.create(req.user._id, req.body);
    ApiResponse.created(res, 'Autopay scheduled', { autopay });
  }),

  list: asyncHandler(async (req, res) => {
    // Settle anything due before listing, so the UI never shows a stale
    // "next run" date that has already passed.
    await autopayService.processDue(req.user._id);
    const [autopays, pending] = await Promise.all([
      autopayService.list(req.user._id),
      autopayService.pendingApprovals(req.user._id),
    ]);
    ApiResponse.send(res, { message: 'Autopays fetched', data: { autopays, pending } });
  }),

  update: asyncHandler(async (req, res) => {
    const autopay = await autopayService.update(req.user._id, req.params.id, req.body);
    ApiResponse.send(res, { message: 'Autopay updated', data: { autopay } });
  }),

  remove: asyncHandler(async (req, res) => {
    await autopayService.remove(req.user._id, req.params.id);
    ApiResponse.send(res, { message: 'Autopay deleted', data: null });
  }),

  confirm: asyncHandler(async (req, res) => {
    const autopay = await autopayService.confirmPending(
      req.user._id,
      req.params.id,
      req.params.pendingId,
      req.body.amount
    );
    ApiResponse.send(res, { message: 'Payment confirmed', data: { autopay } });
  }),

  skip: asyncHandler(async (req, res) => {
    const autopay = await autopayService.skipPending(
      req.user._id,
      req.params.id,
      req.params.pendingId
    );
    ApiResponse.send(res, { message: 'Payment skipped', data: { autopay } });
  }),

  meta: asyncHandler(async (req, res) => {
    ApiResponse.send(res, {
      message: 'Autopay metadata',
      data: {
        frequencies: AUTOPAY_FREQUENCIES,
        types: AUTOPAY_TYPES,
        sources: INCOME_SOURCES,
        categories: EXPENSE_CATEGORIES,
        paymentMethods: PAYMENT_METHODS,
      },
    });
  }),
};
