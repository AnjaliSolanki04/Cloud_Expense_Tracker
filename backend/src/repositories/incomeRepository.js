/**
 * Income repository - all MongoDB access for income records.
 *
 * Same security invariant as expenses: every method takes userId first and
 * scopes the query with it, so cross-tenant reads are impossible here.
 */
const mongoose = require('mongoose');
const Income = require('../models/Income');

function buildFilter(userId, query = {}) {
  const filter = { user: new mongoose.Types.ObjectId(String(userId)) };

  if (query.search) filter.$text = { $search: query.search };
  if (query.source) filter.source = query.source;

  if (query.dateFrom || query.dateTo) {
    filter.date = {};
    if (query.dateFrom) filter.date.$gte = new Date(query.dateFrom);
    if (query.dateTo) {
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
    return Income.create(data);
  },

  findByIdForUser(userId, incomeId) {
    return Income.findOne({ _id: incomeId, user: userId });
  },

  async list(userId, query = {}) {
    const filter = buildFilter(userId, query);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const sortField = SORT_FIELDS[query.sortBy] || 'date';
    const sortOrder = query.order === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      Income.find(filter)
        .sort({ [sortField]: sortOrder, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Income.countDocuments(filter),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
  },

  updateForUser(userId, incomeId, updates) {
    return Income.findOneAndUpdate({ _id: incomeId, user: userId }, updates, {
      new: true,
      runValidators: true,
    });
  },

  deleteForUser(userId, incomeId) {
    return Income.findOneAndDelete({ _id: incomeId, user: userId });
  },

  /** Total income within a date range - the basis of the dynamic budget. */
  async totalInRange(userId, from, to) {
    const [result] = await Income.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(String(userId)),
          date: { $gte: from, $lte: to },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);
    return { total: result?.total || 0, count: result?.count || 0 };
  },

  /** All-time income total - used for the lifetime savings figure. */
  async totalAllTime(userId) {
    const [result] = await Income.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(String(userId)) } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);
    return { total: Math.round((result?.total || 0) * 100) / 100, count: result?.count || 0 };
  },

  /** Income split by source - pie chart on the Income page. */
  bySource(userId, { from, to } = {}) {
    const match = { user: new mongoose.Types.ObjectId(String(userId)) };
    if (from || to) {
      match.date = {};
      if (from) match.date.$gte = from;
      if (to) match.date.$lte = to;
    }
    return Income.aggregate([
      { $match: match },
      { $group: { _id: '$source', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $project: { _id: 0, source: '$_id', total: { $round: ['$total', 2] }, count: 1 } },
    ]);
  },

  /** Income per month for the trailing N months - paired with expense trend. */
  monthlyTrend(userId, months = 6) {
    const from = new Date();
    from.setMonth(from.getMonth() - (months - 1));
    from.setDate(1);
    from.setHours(0, 0, 0, 0);

    return Income.aggregate([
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

  findRecent(userId, limit = 5) {
    return Income.find({ user: userId }).sort({ date: -1, _id: -1 }).limit(limit);
  },

  findInRange(userId, from, to) {
    return Income.find({ user: userId, date: { $gte: from, $lte: to } }).sort({ date: 1 });
  },
};
