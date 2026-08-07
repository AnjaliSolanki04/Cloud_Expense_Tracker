/**
 * Reports page: pick a period (weekly/monthly/yearly/category/custom),
 * preview the aggregated report, and export as CSV or PDF.
 */
import { useCallback, useEffect, useState } from 'react';
import { reportApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import CategoryPie from '../components/charts/CategoryPie';
import { SkeletonCard } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { formatDate } from '../utils/format';

const PERIODS = [
  { value: 'weekly', label: 'Weekly (last 7 days)' },
  { value: 'monthly', label: 'Monthly (this month)' },
  { value: 'yearly', label: 'Yearly (this year)' },
  { value: 'custom', label: 'Custom range' },
];

export default function Reports() {
  useDocumentTitle('Reports');
  const [period, setPeriod] = useState('monthly');
  const [range, setRange] = useState({ from: '', to: '' });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(null); // 'csv' | 'pdf' | null
  const { user } = useAuth();
  const toast = useToast();
  const { fmt } = useCurrency();

  const params = useCallback(() => {
    const p = { period };
    if (period === 'custom') {
      p.from = range.from;
      p.to = range.to;
    }
    return p;
  }, [period, range]);

  const fetchReport = useCallback(() => {
    if (period === 'custom' && (!range.from || !range.to)) return;
    setLoading(true);
    reportApi
      .get(params())
      .then(setReport)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  useEffect(fetchReport, [fetchReport]);

  const handleDownload = async (format) => {
    setDownloading(format);
    try {
      await reportApi.download({ ...params(), format });
      toast.success(`${format.toUpperCase()} downloaded`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Reports</h1>

      {/* Controls */}
      <div className="card flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="period" className="label">Report period</label>
          <select id="period" className="input w-56" value={period} onChange={(e) => setPeriod(e.target.value)}>
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>
        {period === 'custom' && (
          <>
            <div>
              <label htmlFor="r-from" className="label">From</label>
              <input id="r-from" type="date" className="input" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
            </div>
            <div>
              <label htmlFor="r-to" className="label">To</label>
              <input id="r-to" type="date" className="input" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
            </div>
          </>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" loading={downloading === 'csv'} onClick={() => handleDownload('csv')}>
            CSV
          </Button>
          <Button loading={downloading === 'pdf'} onClick={() => handleDownload('pdf')}>
            PDF
          </Button>
        </div>
      </div>

      {loading ? (
        <SkeletonCard lines={6} />
      ) : !report ? (
        <EmptyState icon="report" title="Pick a period" message="Choose a report period (and dates for custom) to generate a report." />
      ) : (
        <>
          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card">
              <p className="text-sm text-ink-500">Total spent</p>
              <p className="mt-1 text-2xl font-bold">{fmt(report.summary.total)}</p>
              <p className="mt-1 text-xs text-ink-400">{report.range.from} → {report.range.to}</p>
            </div>
            <div className="card">
              <p className="text-sm text-ink-500">Expenses</p>
              <p className="mt-1 text-2xl font-bold">{report.summary.count}</p>
              <p className="mt-1 text-xs text-ink-400">avg {fmt(report.summary.average)}</p>
            </div>
            <div className="card">
              <p className="text-sm text-ink-500">Top category</p>
              <p className="mt-1 truncate text-2xl font-bold">{report.summary.topCategory?.category || '—'}</p>
              {report.summary.topCategory && (
                <p className="mt-1 text-xs text-ink-400">{fmt(report.summary.topCategory.total)}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card">
              <h2 className="mb-3 font-semibold">Category breakdown</h2>
              <CategoryPie data={report.byCategory} />
            </div>
            <div className="card overflow-hidden p-0">
              <h2 className="px-5 pt-5 font-semibold">Category totals</h2>
              <table className="mt-3 w-full text-sm">
                <tbody className="divide-y divide-ink-100 dark:divide-ink-800">
                  {report.byCategory.map((row) => (
                    <tr key={row.category}>
                      <td className="px-5 py-2.5"><Badge>{row.category}</Badge></td>
                      <td className="px-5 py-2.5 text-ink-500">{row.count} expense{row.count === 1 ? '' : 's'}</td>
                      <td className="px-5 py-2.5 text-right font-semibold">{fmt(row.total)}</td>
                    </tr>
                  ))}
                  {report.byCategory.length === 0 && (
                    <tr><td className="px-5 py-6 text-center text-ink-400">No expenses in this period</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Expense list */}
          <div className="card overflow-x-auto p-0">
            <h2 className="px-5 pt-5 font-semibold">Expenses in this report ({report.expenses.length})</h2>
            <table className="mt-3 w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-400 dark:border-ink-800">
                  <th className="px-5 py-2">Date</th>
                  <th className="px-5 py-2">Title</th>
                  <th className="px-5 py-2">Category</th>
                  <th className="px-5 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100 dark:divide-ink-800">
                {report.expenses.map((exp) => (
                  <tr key={exp._id}>
                    <td className="px-5 py-2.5 text-ink-500">{formatDate(exp.date)}</td>
                    <td className="px-5 py-2.5 font-medium">{exp.title}</td>
                    <td className="px-5 py-2.5"><Badge>{exp.category}</Badge></td>
                    <td className="px-5 py-2.5 text-right font-semibold">{fmt(exp.amount)}</td>
                  </tr>
                ))}
                {report.expenses.length === 0 && (
                  <tr><td colSpan={4} className="px-5 py-6 text-center text-ink-400">No expenses in this period</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
