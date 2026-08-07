/**
 * Expense repository - all MongoDB access for expenses.
 *
 * SECURITY INVARIANT: every method takes userId as its first argument and
 * scopes the query with it. There is intentionally no way to query
 * expenses without a user filter, which makes cross-tenant data leaks
 * impossible at this layer.
 */
const mongoose = require('mongoose');
const Expense = require('../models/Expense');

/**
 * Translates validated list-query params into a MongoDB filter document.
 * All values arrive pre-validated/sanitised by express-validator, so this
 * builder only assembles typed conditions (never raw user objects) -
 * that is our NoSQL-injection defence in depth.
 */
function buildFilter(userId, query) {
  const filter = { user: new mongoose.Types.ObjectId(String(userId)) };

  if (query.search) filter.$text = { $search: query.search };
  if (query.category) filter.category = query.category;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;

  if (query.dateFrom || query.dateTo) {
    filter.date = {};
    if (query.dateFrom) filter.date.$gte = new Date(query.dateFrom);
    if (query.dateTo) {
      // Make dateTo inclusive of the whole day.
      const to = new Date(query.dateTo);
      to.setHours(23, 59, 59, 999);
      filter.date.$lte = to;
    }
  }

  if (query.minAmount !== undefined || query.maxAmount !== undefined) {
    filter.amount = {};
    if (query.minAmount !== undefined) filter.amount.$gte = Number(query.minAmount);
    if (query.maxAmount !== undefined) filter.amount.$lte = Number(query.maxAmount);
  }

  return filter;
}

const SORT_FIELDS = { date: 'date', amount: 'amount', title: 'title', createdAt: 'createdAt' };

module.exports = {
  create(data) {
    return Expense.create(data);
  },

  findByIdForUser(userId, expenseId) {
    return Expense.findOne({ _id: expenseId, user: userId });
  },

  /**
   * Paginated, filtered, sorted list.
   * Runs the page query and total count in parallel for latency.
   */
  async list(userId, query) {
    const filter = buildFilter(userId, query);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const sortField = SORT_FIELDS[query.sortBy] || 'date';
    const sortOrder = query.order === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      Expense.find(filter)
        .sort({ [sortField]: sortOrder, _id: -1 }) // _id tiebreak = stable pagination
        .skip((page - 1) * limit)
        .limit(limit),
      Expense.countDocuments(filter),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
  },

  updateForUser(userId, expenseId, updates) {
    return Expense.findOneAndUpdate({ _id: expenseId, user: userId }, updates, {
      new: true,
      runValidators: true,
    });
  },

  deleteForUser(userId, expenseId) {
    return Expense.findOneAndDelete({ _id: expenseId, user: userId });
  },

  /**
   * Fetches the caller's expenses among the given ids.
   * Used by bulk delete to learn which receipts need removing from S3 -
   * and, because it is user-scoped, to silently ignore any id belonging to
   * someone else.
   */
  findManyForUser(userId, ids) {
    return Expense.find({ _id: { $in: ids }, user: userId });
  },

  /** Deletes many expenses at once, scoped to the caller. */
  deleteManyForUser(userId, ids) {
    return Expense.deleteMany({ _id: { $in: ids }, user: userId });
  },

  /** Dashboard summary numbers, computed in one aggregation pass. */
  async summary(userId) {
    const uid = new mongoose.Types.ObjectId(String(userId));
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totals] = await Expense.aggregate([
      { $match: { user: uid } },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
          count: { $sum: 1 },
          highest: { $max: '$amount' },
        },
      },
    ]);

    const [monthly] = await Expense.aggregate([
      { $match: { user: uid, date: { $gte: monthStart } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);

    const topCategory = await Expense.aggregate([
      { $match: { user: uid } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } },
      { $limit: 1 },
    ]);

    const highestExpense = await Expense.findOne({ user: uid }).sort({ amount: -1 });

    return {
      totalSpent: totals?.total || 0,
      totalCount: totals?.count || 0,
      monthlySpent: monthly?.total || 0,
      monthlyCount: monthly?.count || 0,
      topCategory: topCategory[0] ? { category: topCategory[0]._id, total: topCategory[0].total } : null,
      highestExpense,
    };
  },

  /** Pie chart data: spend per category, optionally within a date range. */
  byCategory(userId, { from, to } = {}) {
    const match = { user: new mongoose.Types.ObjectId(String(userId)) };
    if (from || to) {
      match.date = {};
      if (from) match.date.$gte = from;
      if (to) match.date.$lte = to;
    }
    return Expense.aggregate([
      { $match: match },
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $project: { _id: 0, category: '$_id', total: { $round: ['$total', 2] }, count: 1 } },
    ]);
  },

  /** Spend split by payment method - "how you paid" report section. */
  byPaymentMethod(userId, { from, to } = {}) {
    const match = { user: new mongoose.Types.ObjectId(String(userId)) };
    if (from || to) {
      match.date = {};
      if (from) match.date.$gte = from;
      if (to) match.date.$lte = to;
    }
    return Expense.aggregate([
      { $match: match },
      { $group: { _id: '$paymentMethod', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $project: { _id: 0, paymentMethod: '$_id', total: { $round: ['$total', 2] }, count: 1 } },
    ]);
  },

  /** Line/bar chart data: spend per month for the trailing N months. */
  monthlyTrend(userId, months = 6) {
    const from = new Date();
    from.setMonth(from.getMonth() - (months - 1));
    from.setDate(1);
    from.setHours(0, 0, 0, 0);

    return Expense.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(String(userId)), date: { $gte: from } } },
      {
        $group: {
          _id: { year: { $year: '$date' }, month: { $month: '$date' } },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      {
        $project: {
          _id: 0,
          year: '$_id.year',
          month: '$_id.month',
          total: { $round: ['$total', 2] },
          count: 1,
        },
      },
    ]);
  },

  /** Total spend within a range - paired with income for the budget meter. */
  async totalInRange(userId, from, to) {
    const [result] = await Expense.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(String(userId)),
          date: { $gte: from, $lte: to },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);
    return { total: Math.round((result?.total || 0) * 100) / 100, count: result?.count || 0 };
  },

  /** All expenses in a range, oldest first - used by report generation. */
  findInRange(userId, from, to) {
    return Expense.find({ user: userId, date: { $gte: from, $lte: to } }).sort({ date: 1 });
  },

  findRecent(userId, limit = 5) {
    return Expense.find({ user: userId }).sort({ date: -1, _id: -1 }).limit(limit);
  },
};
