/**
 * Dashboard: this month's position first, then charts, then recent activity.
 *
 * Metric tiles carry their own sparkline and month-over-month delta, so the
 * top row answers "how much, and which way is it moving" without the reader
 * scrolling to a chart.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { expenseApi, autopayApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import CategoryPie from '../components/charts/CategoryPie';
import IncomeExpenseBar from '../components/charts/IncomeExpenseBar';
import TrendLine from '../components/charts/TrendLine';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Icon from '../components/ui/Icon';
import MiniBars from '../components/ui/MiniBars';
import { SkeletonStats, SkeletonCard } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { formatDate, formatDateTime, monthLabel, ACTIVITY_LABELS } from '../utils/format';

/** Percentage change between the last two values of a series. */
function delta(series) {
  if (!series || series.length < 2) return null;
  const previous = series[series.length - 2];
  const current = series[series.length - 1];
  if (!previous) return current ? 100 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function DeltaChip({ value, invert = false }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  // For spending, "up" is bad - invert flips which direction reads green.
  const good = invert ? value <= 0 : value >= 0;
  return (
    <span
      className={`chip ${
        good
          ? 'bg-positive-500/10 text-positive-600 dark:text-positive-400'
          : 'bg-negative-500/10 text-negative-600 dark:text-negative-400'
      }`}
    >
      <Icon name={value >= 0 ? 'trendUp' : 'trendDown'} size="xs" strokeWidth={2.5} />
      {value >= 0 ? '+' : ''}{value}%
    </span>
  );
}

/**
 * Metric tile: label + icon, big value, delta chip, and a sparkline that
 * fills the bottom of the card.
 */
function StatTile({ icon, label, value, sub, series, seriesLabels, tone = 'accent', deltaValue, invertDelta }) {
  const valueTone = {
    accent: 'text-ink-900 dark:text-white',
    positive: 'text-positive-600 dark:text-positive-400',
    negative: 'text-negative-600 dark:text-negative-400',
    neutral: 'text-ink-900 dark:text-white',
  }[tone];

  return (
    <div className="tile group animate-fade-up transition duration-200 hover:border-ink-300 dark:hover:border-white/[0.14]">
      <div className="flex items-center gap-2">
        <Icon name={icon} size="sm" className="text-ink-400 dark:text-ink-500" />
        <p className="eyebrow truncate">{label}</p>
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-2">
        <p className={`tabular truncate text-[22px] font-semibold leading-none ${valueTone}`}>{value}</p>
        <DeltaChip value={deltaValue} invert={invertDelta} />
      </div>

      {sub && <p className="mt-1.5 truncate text-xs muted">{sub}</p>}

      {series?.length > 1 && (
        <div className="mt-3">
          <MiniBars data={series} labels={seriesLabels} tone={tone} height={40} />
        </div>
      )}
    </div>
  );
}

function SectionCard({ title, subtitle, action, children, className = '' }) {
  return (
    <div className={`card ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export default function Dashboard() {
  useDocumentTitle('Dashboard');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const { user } = useAuth();
  const toast = useToast();
  const { fmt } = useCurrency();

  const load = () =>
    expenseApi
      .dashboard()
      .then(setData)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePending = async (item, action) => {
    setBusyId(item.pendingId);
    try {
      await autopayApi[action](item.autopayId, item.pendingId);
      toast.success(action === 'confirm' ? 'Payment added' : 'Payment skipped');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  // Align the income and expense series onto the same set of months so the
  // sparklines and the derived balance series are directly comparable.
  const series = useMemo(() => {
    if (!data) return null;
    const keyOf = (r) => `${r.year}-${String(r.month).padStart(2, '0')}`;
    const months = new Map();
    for (const row of [...(data.incomeTrend || []), ...(data.monthlyTrend || [])]) {
      months.set(keyOf(row), { year: row.year, month: row.month });
    }
    const ordered = [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, m]) => m);
    const at = (trend, m) => trend?.find((r) => r.year === m.year && r.month === m.month)?.total || 0;

    const income = ordered.map((m) => at(data.incomeTrend, m));
    const spent = ordered.map((m) => at(data.monthlyTrend, m));
    return {
      labels: ordered.map(monthLabel),
      income,
      spent,
      balance: ordered.map((_, i) => income[i] - spent[i]),
    };
  }, [data]);

  if (loading) {
    return (
      <div className="space-y-5">
        <SkeletonStats />
        <div className="grid gap-4 lg:grid-cols-2">
          <SkeletonCard lines={6} />
          <SkeletonCard lines={6} />
        </div>
      </div>
    );
  }

  if (!data) {
    return <EmptyState icon="alert" title="Could not load the dashboard" message="Please refresh the page to try again." />;
  }

  const { summary, byCategory, monthlyTrend, recent, activity, position, lifetime, incomeTrend = [], pendingAutopays = [] } = data;

  const budgetPct = position?.usedPercent;
  const overBudget = budgetPct >= 100;
  const nearBudget = budgetPct >= 80 && budgetPct < 100;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Hello, {user?.name?.split(' ')[0]}</h1>
          <p className="mt-1 text-sm muted">
            Here's your money for {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/expenses/new"
            className="inline-flex items-center gap-2 rounded-lg bg-accent-600 px-4 py-2 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16)] transition hover:bg-accent-700"
          >
            <Icon name="plus" size="sm" />
            Add expense
          </Link>
          <Link
            to="/income"
            className="inline-flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:border-ink-300 hover:bg-ink-50 dark:border-white/[0.09] dark:bg-white/[0.03] dark:text-ink-200 dark:hover:bg-white/[0.06]"
          >
            <Icon name="income" size="sm" />
            Add income
          </Link>
        </div>
      </div>

      {/* Pending autopay approvals */}
      {pendingAutopays.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-amber-300/70 bg-amber-50/70 animate-fade-up dark:border-amber-500/25 dark:bg-amber-500/[0.06]">
          <div className="flex items-center gap-2 border-b border-amber-300/50 px-4 py-2.5 dark:border-amber-500/20">
            <Icon name="clock" size="sm" className="text-amber-600 dark:text-amber-400" />
            <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
              {pendingAutopays.length} scheduled payment{pendingAutopays.length === 1 ? '' : 's'} need
              {pendingAutopays.length === 1 ? 's' : ''} confirmation
            </p>
          </div>
          <ul className="divide-y divide-amber-300/40 dark:divide-amber-500/15">
            {pendingAutopays.map((item) => (
              <li key={item.pendingId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  <p className="text-xs muted">
                    Due {formatDate(item.dueDate)} · {item.category || item.source}
                  </p>
                </div>
                <span className="tabular text-sm font-semibold">{fmt(item.amount)}</span>
                <div className="flex gap-2">
                  <Button size="sm" loading={busyId === item.pendingId} onClick={() => handlePending(item, 'confirm')}>
                    Confirm
                  </Button>
                  <Button size="sm" variant="secondary" disabled={busyId === item.pendingId} onClick={() => handlePending(item, 'skip')}>
                    Skip
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* This month */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon="income"
          label="Income this month"
          value={fmt(position?.income || 0)}
          tone="positive"
          series={series?.income}
          seriesLabels={series?.labels}
          deltaValue={delta(series?.income)}
          sub={position?.incomeCount ? `${position.incomeCount} entries` : 'No income recorded yet'}
        />
        <StatTile
          icon="wallet"
          label="Spent this month"
          value={fmt(position?.spent || 0)}
          tone="accent"
          series={series?.spent}
          seriesLabels={series?.labels}
          deltaValue={delta(series?.spent)}
          invertDelta
          sub={`${position?.expenseCount || 0} expense${position?.expenseCount === 1 ? '' : 's'}`}
        />
        <StatTile
          icon="scale"
          label="Current balance"
          value={fmt(position?.net || 0)}
          tone={position?.net >= 0 ? 'positive' : 'negative'}
          series={series?.balance?.map((v) => Math.abs(v))}
          seriesLabels={series?.labels}
          sub={
            position?.net < 0
              ? 'Spending exceeds income'
              : position?.savingsRate != null
                ? `${position.savingsRate}% of income kept`
                : 'Add income to track balance'
          }
        />
        <StatTile
          icon="category"
          label="Top category"
          value={summary.topCategory?.category || '—'}
          tone="neutral"
          series={byCategory?.slice(0, 8).map((c) => c.total).reverse()}
          seriesLabels={byCategory?.slice(0, 8).map((c) => c.category).reverse()}
          sub={summary.topCategory ? fmt(summary.topCategory.total) : 'No spending yet'}
        />
      </div>

      {/* Budget meter */}
      {budgetPct != null && (
        <div className="card animate-fade-up">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-sm font-medium">Budget usage</p>
              <p className="mt-0.5 text-xs muted">
                {position.budgetSource === 'income'
                  ? `Based on ${fmt(position.income)} earned this month`
                  : `Based on your fixed ${fmt(position.budget)} budget`}
              </p>
            </div>
            <p className="tabular text-sm">
              <span className={`font-semibold ${overBudget ? 'text-negative-600 dark:text-negative-400' : ''}`}>
                {budgetPct}%
              </span>
              <span className="muted"> · {fmt(Math.max(0, position.remaining))} left</span>
            </p>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-ink-200 dark:bg-white/[0.07]">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                overBudget ? 'bg-negative-500' : nearBudget ? 'bg-amber-500' : 'bg-positive-500'
              }`}
              style={{ width: `${Math.min(100, budgetPct)}%` }}
            />
          </div>
          {position.remaining < 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-negative-600 dark:text-negative-400">
              <Icon name="alert" size="xs" />
              You've spent {fmt(Math.abs(position.remaining))} more than you earned this month.
            </p>
          )}
        </div>
      )}

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Spending by category" subtitle="All time">
          <CategoryPie data={byCategory} />
        </SectionCard>
        <SectionCard title="Income vs spending" subtitle="Last 6 months">
          <IncomeExpenseBar incomeTrend={incomeTrend} expenseTrend={monthlyTrend} />
        </SectionCard>
      </div>

      <SectionCard title="Spending trend" subtitle="Monthly totals">
        <TrendLine data={monthlyTrend} />
      </SectionCard>

      {/* All-time */}
      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile
          icon="chart"
          label="Total spent (all time)"
          value={fmt(summary.totalSpent)}
          tone="neutral"
          sub={`${summary.totalCount} expenses recorded`}
        />
        <StatTile
          icon="bank"
          label="Total savings (all time)"
          value={fmt(lifetime?.saved || 0)}
          tone={lifetime?.saved >= 0 ? 'positive' : 'negative'}
          sub={
            lifetime?.income
              ? `${fmt(lifetime.income)} earned − ${fmt(lifetime.spent)} spent`
              : 'Record income to see your savings'
          }
        />
      </div>

      {/* Recent activity */}
      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          title="Recent expenses"
          className="lg:col-span-2"
          action={
            <Link
              to="/expenses"
              className="inline-flex items-center gap-1 text-sm font-medium text-accent-600 transition hover:gap-1.5 dark:text-accent-400"
            >
              View all <Icon name="arrowRight" size="xs" />
            </Link>
          }
        >
          {recent.length === 0 ? (
            <EmptyState
              icon="receipt"
              title="No expenses yet"
              message="Add your first expense to see it here."
              actionLabel="Add expense"
              actionTo="/expenses/new"
            />
          ) : (
            <ul className="-mx-2 divide-y divide-ink-100 dark:divide-white/[0.05]">
              {recent.map((exp) => (
                <li key={exp._id}>
                  <Link
                    to={`/expenses/${exp._id}`}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition hover:bg-ink-50 dark:hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{exp.title}</p>
                      <p className="text-xs muted">{formatDate(exp.date)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <Badge>{exp.category}</Badge>
                      <span className="tabular text-sm font-medium">{fmt(exp.amount)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Activity">
          {activity.length === 0 ? (
            <p className="py-6 text-center text-sm muted">Nothing yet.</p>
          ) : (
            <ol className="relative space-y-3.5 pl-4">
              <span className="absolute left-[3px] top-1.5 h-[calc(100%-12px)] w-px bg-ink-200 dark:bg-white/[0.08]" />
              {activity.map((item) => (
                <li key={item._id} className="relative">
                  <span className="absolute -left-4 top-1.5 h-[7px] w-[7px] rounded-full bg-ink-300 ring-2 ring-white dark:bg-ink-600 dark:ring-[#0a0a0c]" />
                  <p className="text-sm">{ACTIVITY_LABELS[item.action] || item.action}</p>
                  <p className="text-xs muted">{formatDateTime(item.createdAt)}</p>
                </li>
              ))}
            </ol>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
