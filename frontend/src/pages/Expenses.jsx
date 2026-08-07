/**
 * Expense list: live search, filters, sorting, pagination, and multi-select
 * with bulk delete.
 *
 * Selection is keyed by expense id and cleared whenever the underlying
 * query changes, so you can never delete a row you can no longer see.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { expenseApi } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import useDebounce from '../hooks/useDebounce';
import useDocumentTitle from '../hooks/useDocumentTitle';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import Icon from '../components/ui/Icon';
import Modal from '../components/ui/Modal';
import { SkeletonTable } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import { formatDate } from '../utils/format';

const initialFilters = {
  search: '',
  category: '',
  paymentMethod: '',
  dateFrom: '',
  dateTo: '',
  minAmount: '',
  maxAmount: '',
  sortBy: 'date',
  order: 'desc',
};

const SORT_OPTIONS = [
  { value: 'date:desc', label: 'Newest first' },
  { value: 'date:asc', label: 'Oldest first' },
  { value: 'amount:desc', label: 'Amount: high to low' },
  { value: 'amount:asc', label: 'Amount: low to high' },
  { value: 'title:asc', label: 'Title: A to Z' },
];

export default function Expenses() {
  useDocumentTitle('Expenses');
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ expenses: [], meta: { total: 0, totalPages: 1 } });
  const [meta, setMeta] = useState({ categories: [], paymentMethods: [] });
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();
  const { fmt } = useCurrency();

  const debouncedSearch = useDebounce(filters.search);

  useEffect(() => {
    expenseApi.meta().then(setMeta).catch(() => {});
  }, []);

  const fetchExpenses = useCallback(() => {
    setLoading(true);
    const params = { page, limit: 10, sortBy: filters.sortBy, order: filters.order };
    if (debouncedSearch) params.search = debouncedSearch;
    for (const key of ['category', 'paymentMethod', 'dateFrom', 'dateTo', 'minAmount', 'maxAmount']) {
      if (filters[key] !== '') params[key] = filters[key];
    }
    expenseApi
      .list(params)
      .then((res) => setData({ expenses: res.data.expenses, meta: res.meta }))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, debouncedSearch, filters.category, filters.paymentMethod, filters.dateFrom, filters.dateTo, filters.minAmount, filters.maxAmount, filters.sortBy, filters.order]);

  useEffect(fetchExpenses, [fetchExpenses]);

  // Any change to what's on screen invalidates the current selection.
  useEffect(() => setSelected(new Set()), [page, debouncedSearch, filters]);

  const setFilter = (field) => (e) => {
    setFilters((f) => ({ ...f, [field]: e.target.value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters(initialFilters);
    setPage(1);
  };

  const activeFilterCount = ['category', 'paymentMethod', 'dateFrom', 'dateTo', 'minAmount', 'maxAmount']
    .filter((key) => filters[key] !== '').length;

  // ---- selection ----------------------------------------------------------
  const rows = data.expenses;
  const allSelected = rows.length > 0 && rows.every((e) => selected.has(e._id));
  const someSelected = selected.size > 0 && !allSelected;

  const toggleOne = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(rows.map((e) => e._id)));

  const selectedTotal = useMemo(
    () => rows.filter((e) => selected.has(e._id)).reduce((sum, e) => sum + e.amount, 0),
    [rows, selected]
  );

  const handleBulkDelete = async () => {
    setDeleting(true);
    try {
      const { deleted } = await expenseApi.bulkDelete([...selected]);
      toast.success(`${deleted} expense${deleted === 1 ? '' : 's'} deleted`);
      setSelected(new Set());
      setConfirmOpen(false);
      // Step back a page if we just emptied the last one.
      if (rows.length === deleted && page > 1) setPage((p) => p - 1);
      else fetchExpenses();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Expenses</h1>
          <p className="mt-1 text-sm muted">
            {data.meta.total} expense{data.meta.total === 1 ? '' : 's'} recorded
          </p>
        </div>
        <Link
          to="/expenses/new"
          className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-accent-600 px-4 text-sm font-medium text-white transition hover:bg-accent-700"
          style={{ height: '2.375rem' }}
        >
          <Icon name="plus" size="sm" />
          Add expense
        </Link>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Icon
            name="search"
            size="sm"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
          />
          <input
            type="search"
            value={filters.search}
            onChange={setFilter('search')}
            placeholder="Search expenses…"
            aria-label="Search expenses"
            className="input pl-9"
          />
        </div>

        <Button
          variant="secondary"
          icon="filter"
          onClick={() => setShowFilters((s) => !s)}
          className={activeFilterCount ? 'border-accent-300 text-accent-700 dark:border-accent-800 dark:text-accent-300' : ''}
        >
          Filters
          {activeFilterCount > 0 && (
            <span className="ml-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent-600 px-1 text-[11px] font-semibold text-white">
              {activeFilterCount}
            </span>
          )}
        </Button>

        <select
          aria-label="Sort expenses"
          className="input w-auto cursor-pointer"
          value={`${filters.sortBy}:${filters.order}`}
          onChange={(e) => {
            const [sortBy, order] = e.target.value.split(':');
            setFilters((f) => ({ ...f, sortBy, order }));
            setPage(1);
          }}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="card grid gap-4 animate-fade-up sm:grid-cols-2 lg:grid-cols-4">
          <Select id="f-category" label="Category" value={filters.category} onChange={setFilter('category')} options={meta.categories} placeholder="All categories" />
          <Select id="f-payment" label="Payment method" value={filters.paymentMethod} onChange={setFilter('paymentMethod')} options={meta.paymentMethods} placeholder="All methods" />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="f-from" className="label">From</label>
              <input id="f-from" type="date" className="input" value={filters.dateFrom} onChange={setFilter('dateFrom')} />
            </div>
            <div>
              <label htmlFor="f-to" className="label">To</label>
              <input id="f-to" type="date" className="input" value={filters.dateTo} onChange={setFilter('dateTo')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="f-min" className="label">Min amount</label>
              <input id="f-min" type="number" min="0" className="input" value={filters.minAmount} onChange={setFilter('minAmount')} placeholder="0" />
            </div>
            <div>
              <label htmlFor="f-max" className="label">Max amount</label>
              <input id="f-max" type="number" min="0" className="input" value={filters.maxAmount} onChange={setFilter('maxAmount')} placeholder="Any" />
            </div>
          </div>
          {activeFilterCount > 0 && (
            <div className="sm:col-span-2 lg:col-span-4">
              <Button variant="ghost" size="sm" icon="close" onClick={clearFilters}>
                Clear all filters
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Selection toolbar - replaces the table header area when active */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-accent-200 bg-accent-50 px-4 py-2.5 animate-fade-in dark:border-accent-900 dark:bg-accent-950/40">
          <span className="text-sm font-medium text-accent-900 dark:text-accent-200">
            {selected.size} selected
          </span>
          <span className="text-sm text-accent-700/80 dark:text-accent-300/80">
            {fmt(selectedTotal)}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button variant="danger" size="sm" icon="trash" onClick={() => setConfirmOpen(true)}>
              Delete selected
            </Button>
          </div>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <SkeletonTable rows={8} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="search"
          title="No expenses found"
          message={
            activeFilterCount || debouncedSearch
              ? 'Try changing or clearing your filters.'
              : 'Add your first expense and it will show up here.'
          }
          actionLabel={!activeFilterCount && !debouncedSearch ? 'Add expense' : undefined}
          actionTo="/expenses/new"
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-ink-200 bg-white dark:border-ink-800 dark:bg-ink-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px]">
              <thead>
                <tr className="border-b border-ink-200 dark:border-ink-800">
                  <th className="w-10 pl-4">
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={allSelected}
                      ref={(el) => el && (el.indeterminate = someSelected)}
                      onChange={toggleAll}
                      aria-label="Select all expenses on this page"
                    />
                  </th>
                  <th className="th">Expense</th>
                  <th className="th">Category</th>
                  <th className="th">Method</th>
                  <th className="th">Date</th>
                  <th className="th text-right">Amount</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100 dark:divide-ink-800">
                {rows.map((exp) => {
                  const isSelected = selected.has(exp._id);
                  return (
                    <tr
                      key={exp._id}
                      className={`group transition ${
                        isSelected
                          ? 'bg-accent-50/70 dark:bg-accent-950/30'
                          : 'hover:bg-ink-50 dark:hover:bg-ink-800/40'
                      }`}
                    >
                      <td className="pl-4">
                        <input
                          type="checkbox"
                          className="checkbox"
                          checked={isSelected}
                          onChange={() => toggleOne(exp._id)}
                          aria-label={`Select ${exp.title}`}
                        />
                      </td>
                      <td className="td">
                        <Link
                          to={`/expenses/${exp._id}`}
                          className="font-medium text-ink-900 transition hover:text-accent-600 dark:text-ink-100 dark:hover:text-accent-400"
                        >
                          {exp.title}
                        </Link>
                        {exp.receipt && (
                          <span className="ml-2 inline-flex align-middle text-ink-400" title="Has a receipt">
                            <Icon name="receipt" size="xs" />
                          </span>
                        )}
                      </td>
                      <td className="td"><Badge>{exp.category}</Badge></td>
                      <td className="td muted">{exp.paymentMethod}</td>
                      <td className="td muted whitespace-nowrap">{formatDate(exp.date)}</td>
                      <td className="td tabular text-right font-medium text-ink-900 dark:text-ink-100">
                        {fmt(exp.amount)}
                      </td>
                      <td className="pr-3 text-right">
                        <Link
                          to={`/expenses/${exp._id}/edit`}
                          className="inline-grid h-7 w-7 place-items-center rounded-md text-ink-400 opacity-0 transition hover:bg-ink-100 hover:text-ink-700 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-ink-800 dark:hover:text-ink-200"
                          aria-label={`Edit ${exp.title}`}
                        >
                          <Icon name="edit" size="xs" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination inside the table card */}
          {data.meta.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-ink-200 px-4 py-3 dark:border-ink-800">
              <p className="text-xs muted">
                Page {data.meta.page} of {data.meta.totalPages}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" icon="chevronLeft" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" iconRight="chevronRight" disabled={page >= data.meta.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        open={confirmOpen}
        title={`Delete ${selected.size} expense${selected.size === 1 ? '' : 's'}?`}
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        danger
        loading={deleting}
        onConfirm={handleBulkDelete}
        onClose={() => setConfirmOpen(false)}
      >
        This permanently removes {selected.size === 1 ? 'this expense' : 'these expenses'} and any
        attached receipts, totalling <strong>{fmt(selectedTotal)}</strong>. This cannot be undone.
      </Modal>
    </div>
  );
}
