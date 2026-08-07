/**
 * Budget calculation - the bridge between income and expenses.
 *
 * The user's spendable budget for a month is resolved in this order:
 *   1. budgetMode 'income' AND income recorded that month -> that income
 *   2. otherwise -> the manual monthlyBudget on their profile
 *
 * Falling back matters: on the 1st of the month, before salary is logged,
 * an income-only budget would read ₹0 and every expense would look like a
 * 100% overspend. The fallback keeps the meter meaningful.
 */
const incomeRepository = require('../repositories/incomeRepository');
const expenseRepository = require('../repositories/expenseRepository');
const { toLocalMonth } = require('../utils/date');

/** Start/end Date objects for the month containing `ref`. */
function monthBounds(ref = new Date()) {
  return {
    start: new Date(ref.getFullYear(), ref.getMonth(), 1),
    end: new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999),
  };
}

module.exports = {
  monthBounds,

  /**
   * Income vs spending for a given month.
   * @param {object} user Mongoose user document (needs budgetMode/monthlyBudget)
   */
  async monthlyPosition(user, ref = new Date()) {
    const { start, end } = monthBounds(ref);

    const [income, expenses] = await Promise.all([
      incomeRepository.totalInRange(user._id, start, end),
      expenseRepository.totalInRange(user._id, start, end),
    ]);

    const usesIncome = user.budgetMode !== 'fixed' && income.total > 0;
    const budget = usesIncome ? income.total : user.monthlyBudget || 0;

    const spent = expenses.total;
    const remaining = Math.round((budget - spent) * 100) / 100;
    const net = Math.round((income.total - spent) * 100) / 100;

    return {
      month: toLocalMonth(start),
      income: income.total,
      incomeCount: income.count,
      spent,
      expenseCount: expenses.count,
      // What the budget was derived from, so the UI can explain itself.
      budget,
      budgetSource: usesIncome ? 'income' : 'fixed',
      remaining,
      // Net savings this month (can be negative = spending beyond earnings).
      net,
      usedPercent: budget > 0 ? Math.round((spent / budget) * 100) : null,
      savingsRate: income.total > 0 ? Math.round((net / income.total) * 100) : null,
    };
  },
};
