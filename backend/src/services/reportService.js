/**
 * Report generation - resolves a period into a date range, aggregates the
 * data, and (for exports) renders CSV or streams PDF.
 */
const ApiError = require('../utils/ApiError');
const expenseRepository = require('../repositories/expenseRepository');
const incomeRepository = require('../repositories/incomeRepository');
const activityRepository = require('../repositories/activityRepository');
const { buildCsv, buildSectionedCsv } = require('../utils/csv');
const { streamReportPdf } = require('../utils/pdf');
const { toLocalIso } = require('../utils/date');
const ratesService = require('./ratesService');

/** Maps a period name (+ optional custom bounds) to [from, to] dates. */
function resolveRange(period, { from, to } = {}) {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  switch (period) {
    case 'weekly': {
      const start = new Date(now);
      start.setDate(now.getDate() - 6); // trailing 7 days inclusive
      start.setHours(0, 0, 0, 0);
      return { from: start, to: endOfToday, label: 'Weekly Report (last 7 days)' };
    }
    case 'monthly': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: start, to: endOfToday, label: 'Monthly Report (current month)' };
    }
    case 'yearly': {
      const start = new Date(now.getFullYear(), 0, 1);
      return { from: start, to: endOfToday, label: 'Yearly Report (current year)' };
    }
    case 'category': {
      // Category report defaults to the current month unless custom bounds given.
      const start = from ? new Date(from) : new Date(now.getFullYear(), now.getMonth(), 1);
      const end = to ? new Date(to) : endOfToday;
      end.setHours(23, 59, 59, 999);
      return { from: start, to: end, label: 'Category Report' };
    }
    case 'custom': {
      if (!from || !to) throw ApiError.badRequest('Custom reports require from and to dates');
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      return { from: new Date(from), to: end, label: 'Custom Range Report' };
    }
    default:
      throw ApiError.badRequest('Invalid report period');
  }
}

async function buildReport(userId, period, bounds) {
  const { from, to, label } = resolveRange(period, bounds);

  // Income is included so reports show the full picture, not just outflow.
  const [expenses, byCategory, byPaymentMethod, incomes, incomeBySource] = await Promise.all([
    expenseRepository.findInRange(userId, from, to),
    expenseRepository.byCategory(userId, { from, to }),
    expenseRepository.byPaymentMethod(userId, { from, to }),
    incomeRepository.findInRange(userId, from, to),
    incomeRepository.bySource(userId, { from, to }),
  ]);

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const income = incomes.reduce((sum, i) => sum + i.amount, 0);
  const round = (n) => Math.round(n * 100) / 100;

  return {
    periodLabel: label,
    range: { from: toLocalIso(from), to: toLocalIso(to) },
    summary: {
      total: round(total),
      count: expenses.length,
      average: expenses.length ? round(total / expenses.length) : 0,
      topCategory: byCategory[0] || null,
      income: round(income),
      incomeCount: incomes.length,
      net: round(income - total),
      savingsRate: income > 0 ? Math.round(((income - total) / income) * 100) : null,
    },
    byCategory,
    byPaymentMethod,
    incomeBySource,
    expenses,
    incomes,
  };
}

/**
 * Rewrites every amount in a report into the display currency.
 *
 * Exports are static files - the reader can't re-convert them later - so
 * the figures must already be in the currency the user is looking at. The
 * on-screen UI converts client-side; this is the equivalent for downloads.
 */
async function convertReport(report, base, display) {
  if (!display || display === base) return report;

  const { rates } = await ratesService.getRates(base);
  const rate = rates?.[display];
  if (!rate) return report; // rates unavailable: leave base amounts as-is

  const c = (n) => Math.round((Number(n) || 0) * rate * 100) / 100;

  return {
    ...report,
    summary: {
      ...report.summary,
      total: c(report.summary.total),
      average: c(report.summary.average),
      income: c(report.summary.income),
      net: c(report.summary.net),
      topCategory: report.summary.topCategory
        ? { ...report.summary.topCategory, total: c(report.summary.topCategory.total) }
        : null,
    },
    byCategory: report.byCategory.map((r) => ({ ...r, total: c(r.total) })),
    byPaymentMethod: report.byPaymentMethod.map((r) => ({ ...r, total: c(r.total) })),
    incomeBySource: report.incomeBySource.map((r) => ({ ...r, total: c(r.total) })),
    // Mongoose docs -> plain objects so the amount override sticks.
    expenses: report.expenses.map((e) => ({ ...(e.toJSON ? e.toJSON() : e), amount: c(e.amount) })),
    incomes: report.incomes.map((i) => ({ ...(i.toJSON ? i.toJSON() : i), amount: c(i.amount) })),
  };
}

module.exports = {
  buildReport,
  convertReport,

  /**
   * CSV export, organised into readable sections (summary, category and
   * payment breakdowns, income, then the full expense list) instead of one
   * undifferentiated table.
   */
  async exportCsv(userId, period, bounds, currency = 'INR', base = 'INR') {
    const report = await convertReport(await buildReport(userId, period, bounds), base, currency);
    const { summary } = report;
    const pct = (v) => (summary.total ? `${((v / summary.total) * 100).toFixed(1)}%` : '0.0%');

    const sections = [
      {
        title: 'CloudLedger Report',
        rows: [
          ['Report type', report.periodLabel],
          ['Period', `${report.range.from} to ${report.range.to}`],
          ['Currency', currency],
          ['Generated', new Date().toISOString()],
        ],
      },
      {
        title: 'Summary',
        headers: ['Metric', 'Value'],
        rows: [
          ['Total income', summary.income.toFixed(2)],
          ['Total spent', summary.total.toFixed(2)],
          [summary.net >= 0 ? 'Net saved' : 'Net overspend', Math.abs(summary.net).toFixed(2)],
          ['Savings rate', summary.savingsRate !== null ? `${summary.savingsRate}%` : 'n/a'],
          ['Number of expenses', summary.count],
          ['Average expense', summary.average.toFixed(2)],
          ['Top category', summary.topCategory?.category || 'n/a'],
        ],
      },
      {
        title: 'Spending by category',
        headers: ['Category', 'Transactions', 'Amount', '% of spend'],
        rows: report.byCategory.map((c) => [c.category, c.count, c.total.toFixed(2), pct(c.total)]),
      },
      {
        title: 'Spending by payment method',
        headers: ['Payment method', 'Transactions', 'Amount', '% of spend'],
        rows: report.byPaymentMethod.map((p) => [
          p.paymentMethod, p.count, p.total.toFixed(2), pct(p.total),
        ]),
      },
    ];

    if (report.incomes.length) {
      sections.push({
        title: 'Income',
        headers: ['Date', 'Title', 'Source', 'Amount', 'Description'],
        rows: report.incomes.map((i) => [
          toLocalIso(new Date(i.date)), i.title, i.source, i.amount.toFixed(2), i.description,
        ]),
      });
    }

    sections.push({
      title: 'All expenses',
      headers: ['Date', 'Title', 'Category', 'Payment Method', 'Amount', 'Description', 'Tags'],
      rows: report.expenses.map((e) => [
        toLocalIso(new Date(e.date)),
        e.title,
        e.category,
        e.paymentMethod,
        e.amount.toFixed(2),
        e.description,
        e.tags.join('; '),
      ]),
    });

    const csv = buildSectionedCsv(sections);
    await activityRepository.record(userId, 'REPORT_EXPORTED', { format: 'csv', period });
    return { csv, filename: `cloudledger-${period}-report.csv` };
  },

  async exportPdf(userId, user, period, bounds, res, currency = 'INR', base = 'INR') {
    const report = await convertReport(await buildReport(userId, period, bounds), base, currency);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="cloudledger-${period}-report.pdf"`
    );

    await activityRepository.record(userId, 'REPORT_EXPORTED', { format: 'pdf', period });
    streamReportPdf(res, report, user, currency);
  },
};
