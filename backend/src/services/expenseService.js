/**
 * Expense business logic - orchestrates repository + storage + activity log.
 *
 * The controller passes a validated payload and the authenticated user;
 * this layer enforces domain rules and coordinates side effects (S3
 * uploads/deletes, activity records). It never touches req/res.
 */
const ApiError = require('../utils/ApiError');
const expenseRepository = require('../repositories/expenseRepository');
const activityRepository = require('../repositories/activityRepository');
const storageService = require('./storageService');
const logger = require('../utils/logger');

/** Attaches a fresh presigned receiptUrl to an expense's JSON form. */
async function withReceiptUrl(expenseDoc) {
  const expense = expenseDoc.toJSON ? expenseDoc.toJSON() : expenseDoc;
  if (expense.receipt?.key) {
    expense.receipt.url = await storageService.getReceiptUrl(expense.receipt.key);
  }
  return expense;
}

module.exports = {
  withReceiptUrl,

  async create(userId, payload, file) {
    let receipt = null;

    // Upload FIRST, save SECOND: if S3 fails we abort before writing to
    // MongoDB, so we never persist an expense pointing at a missing file.
    if (file) {
      const { key } = await storageService.uploadReceipt(userId, file);
      receipt = {
        key,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      };
    }

    const expense = await expenseRepository.create({ ...payload, user: userId, receipt });
    await activityRepository.record(userId, 'EXPENSE_CREATED', {
      expenseId: expense._id,
      title: expense.title,
      amount: expense.amount,
    });

    return withReceiptUrl(expense);
  },

  async list(userId, query) {
    const result = await expenseRepository.list(userId, query);
    const items = await Promise.all(result.items.map(withReceiptUrl));
    return { ...result, items };
  },

  async getById(userId, expenseId) {
    const expense = await expenseRepository.findByIdForUser(userId, expenseId);
    if (!expense) throw ApiError.notFound('Expense not found');
    return withReceiptUrl(expense);
  },

  async update(userId, expenseId, payload) {
    const expense = await expenseRepository.updateForUser(userId, expenseId, payload);
    if (!expense) throw ApiError.notFound('Expense not found');

    await activityRepository.record(userId, 'EXPENSE_UPDATED', {
      expenseId: expense._id,
      title: expense.title,
    });
    return withReceiptUrl(expense);
  },

  async remove(userId, expenseId) {
    const expense = await expenseRepository.deleteForUser(userId, expenseId);
    if (!expense) throw ApiError.notFound('Expense not found');

    // The DB row is already gone; a failed S3 cleanup should not fail the
    // user's request. Log it for reconciliation instead.
    if (expense.receipt?.key) {
      try {
        await storageService.deleteReceipt(expense.receipt.key);
      } catch (err) {
        logger.error(`Orphaned S3 object ${expense.receipt.key} (cleanup failed)`, err);
      }
    }

    await activityRepository.record(userId, 'EXPENSE_DELETED', {
      expenseId: expense._id,
      title: expense.title,
    });
  },

  /**
   * Deletes several expenses in one request.
   *
   * Ids owned by another user are simply not matched (the queries are
   * user-scoped), so a crafted request can never delete someone else's
   * data - and the response reports what was actually removed.
   */
  async removeMany(userId, ids) {
    const expenses = await expenseRepository.findManyForUser(userId, ids);
    if (expenses.length === 0) {
      throw ApiError.notFound('No matching expenses found to delete');
    }

    const { deletedCount } = await expenseRepository.deleteManyForUser(
      userId,
      expenses.map((e) => e._id)
    );

    // Clean up receipts after the rows are gone. A failure here leaves an
    // orphaned object, which is logged for reconciliation but must not
    // fail the user's request.
    const keys = expenses.filter((e) => e.receipt?.key).map((e) => e.receipt.key);
    await Promise.all(
      keys.map((key) =>
        storageService.deleteReceipt(key).catch((err) => {
          logger.error(`Orphaned S3 object ${key} (bulk delete cleanup failed)`, err);
        })
      )
    );

    await activityRepository.record(userId, 'EXPENSE_DELETED', { count: deletedCount, bulk: true });
    return { deleted: deletedCount };
  },

  /** Upload or replace the receipt on an existing expense. */
  async attachReceipt(userId, expenseId, file) {
    if (!file) throw ApiError.badRequest('No receipt file provided (field name: "receipt")');

    const expense = await expenseRepository.findByIdForUser(userId, expenseId);
    if (!expense) throw ApiError.notFound('Expense not found');

    const previousKey = expense.receipt?.key;
    const { key } = await storageService.uploadReceipt(userId, file);

    expense.receipt = {
      key,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      uploadedAt: new Date(),
    };
    await expense.save();

    // Delete the replaced object only after the new one is safely stored.
    if (previousKey) {
      try {
        await storageService.deleteReceipt(previousKey);
      } catch (err) {
        logger.error(`Orphaned S3 object ${previousKey} (replace cleanup failed)`, err);
      }
    }

    await activityRepository.record(userId, 'RECEIPT_UPLOADED', { expenseId: expense._id });
    return withReceiptUrl(expense);
  },

  async removeReceipt(userId, expenseId) {
    const expense = await expenseRepository.findByIdForUser(userId, expenseId);
    if (!expense) throw ApiError.notFound('Expense not found');
    if (!expense.receipt?.key) throw ApiError.badRequest('This expense has no receipt');

    await storageService.deleteReceipt(expense.receipt.key);
    expense.receipt = null;
    await expense.save();

    await activityRepository.record(userId, 'RECEIPT_DELETED', { expenseId: expense._id });
    return expense.toJSON();
  },

  async dashboard(userId) {
    const [summary, byCategory, monthlyTrend, recentDocs, activity] = await Promise.all([
      expenseRepository.summary(userId),
      expenseRepository.byCategory(userId),
      expenseRepository.monthlyTrend(userId, 6),
      expenseRepository.findRecent(userId, 5),
      activityRepository.findRecent(userId, 8),
    ]);

    const recent = await Promise.all(recentDocs.map(withReceiptUrl));
    if (summary.highestExpense) {
      summary.highestExpense = await withReceiptUrl(summary.highestExpense);
    }

    return { summary, byCategory, monthlyTrend, recent, activity };
  },
};
