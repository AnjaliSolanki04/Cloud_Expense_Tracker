/**
 * Income business logic.
 */
const ApiError = require('../utils/ApiError');
const incomeRepository = require('../repositories/incomeRepository');
const activityRepository = require('../repositories/activityRepository');

module.exports = {
  async create(userId, payload) {
    const income = await incomeRepository.create({ ...payload, user: userId });
    await activityRepository.record(userId, 'INCOME_ADDED', {
      incomeId: income._id,
      title: income.title,
      amount: income.amount,
    });
    return income.toJSON();
  },

  async list(userId, query) {
    const result = await incomeRepository.list(userId, query);
    return { ...result, items: result.items.map((doc) => doc.toJSON()) };
  },

  async getById(userId, incomeId) {
    const income = await incomeRepository.findByIdForUser(userId, incomeId);
    if (!income) throw ApiError.notFound('Income entry not found');
    return income.toJSON();
  },

  async update(userId, incomeId, payload) {
    const income = await incomeRepository.updateForUser(userId, incomeId, payload);
    if (!income) throw ApiError.notFound('Income entry not found');
    await activityRepository.record(userId, 'INCOME_UPDATED', {
      incomeId: income._id,
      title: income.title,
    });
    return income.toJSON();
  },

  async remove(userId, incomeId) {
    const income = await incomeRepository.deleteForUser(userId, incomeId);
    if (!income) throw ApiError.notFound('Income entry not found');
    await activityRepository.record(userId, 'INCOME_DELETED', {
      incomeId: income._id,
      title: income.title,
    });
  },

  /** Everything the Income page needs in one call. */
  async overview(userId) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const yearStart = new Date(now.getFullYear(), 0, 1);

    const [thisMonth, thisYear, bySource, monthlyTrend, recent] = await Promise.all([
      incomeRepository.totalInRange(userId, monthStart, monthEnd),
      incomeRepository.totalInRange(userId, yearStart, monthEnd),
      incomeRepository.bySource(userId),
      incomeRepository.monthlyTrend(userId, 6),
      incomeRepository.findRecent(userId, 5),
    ]);

    return {
      summary: {
        monthTotal: thisMonth.total,
        monthCount: thisMonth.count,
        yearTotal: thisYear.total,
        topSource: bySource[0] || null,
      },
      bySource,
      monthlyTrend,
      recent: recent.map((doc) => doc.toJSON()),
    };
  },
};
