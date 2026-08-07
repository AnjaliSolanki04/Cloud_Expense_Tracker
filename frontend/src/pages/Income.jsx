/**
 * Income page: add income from any number of sources, see this month's
 * total (which becomes the spending budget), source breakdown, and history.
 */
import { useCallback, useEffect, useState } from 'react';
import { incomeApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import SourcePie from '../components/charts/SourcePie';
import { SkeletonCard } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { formatDate } from '../utils/format';

const emptyForm = {
  title: '',
  amount: '',
  source: '',
  date: new Date().toISOString().slice(0, 10),
  description: '',
};

export default function Income() {
  useDocumentTitle('Income');
  const [overview, setOverview] = useState(null);
  const [list, setList] = useState({ incomes: [], meta: { total: 0, totalPages: 1 } });
  const [sources, setSources] = useState([]);
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { user } = useAuth();
  const toast = useToast();
  const { fmt } = useCurrency();

  useEffect(() => {
    incomeApi.meta().then((m) => setSources(m.sources)).catch(() => {});
  }, []);

  const refresh = useCallback(() => {
    setLoading(true);
    Promise.all([incomeApi.overview(), incomeApi.list({ page, limit: 10 })])
      .then(([ov, res]) => {
        setOverview(ov);
        setList({ incomes: res.data.incomes, meta: res.meta });
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  useEffect(refresh, [refresh]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 2) next.title = 'Title must be at least 2 characters';
    if (!form.amount || Number(form.amount) <= 0) next.amount = 'Enter a positive amount';
    if (!form.source) next.source = 'Pick a source';
    if (!form.date) next.date = 'Pick a date';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        amount: Number(form.amount),
        source: form.source,
        date: form.date,
        description: form.description.trim(),
      };
      if (editingId) {
        await incomeApi.update(editingId, payload);
        toast.success('Income updated');
      } else {
        await incomeApi.create(payload);
        toast.success('Income added');
      }
      setForm(emptyForm);
      setEditingId(null);
      refresh();
    } catch (err) {
      toast.error(err.errors?.[0]?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (income) => {
    setEditingId(income._id);
    setForm({
      title: income.title,
      amount: income.amount,
      source: income.source,
      date: new Date(income.date).toISOString().slice(0, 10),
      description: income.description || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async () => {
    try {
      await incomeApi.remove(deleteTarget._id);
      toast.success('Income deleted');
      setDeleteTarget(null);
      refresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Income</h1>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          Record what you earn from every source. Your monthly income becomes your spending budget.
        </p>
      </div>

      {/* Summary */}
      {loading && !overview ? (
        <SkeletonCard lines={3} />
      ) : overview ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card">
            <p className="text-sm text-ink-500">This month</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {fmt(overview.summary.monthTotal)}
            </p>
            <p className="mt-1 text-xs text-ink-400">
              {overview.summary.monthCount} entr{overview.summary.monthCount === 1 ? 'y' : 'ies'}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-ink-500">This year</p>
            <p className="mt-1 text-2xl font-bold">{fmt(overview.summary.yearTotal)}</p>
          </div>
          <div className="card">
            <p className="text-sm text-ink-500">Top source</p>
            <p className="mt-1 truncate text-2xl font-bold">{overview.summary.topSource?.source || '—'}</p>
            {overview.summary.topSource && (
              <p className="mt-1 text-xs text-ink-400">
                {fmt(overview.summary.topSource.total)}
              </p>
            )}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Add / edit form */}
        <form onSubmit={handleSubmit} className="card space-y-4" noValidate>
          <h2 className="font-semibold">{editingId ? 'Edit income' : 'Add income'}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input id="i-title" label="Title *" value={form.title} onChange={set('title')} error={errors.title} placeholder="July salary" maxLength={100} />
            <Input id="i-amount" label="Amount *" type="number" min="0.01" step="0.01" value={form.amount} onChange={set('amount')} error={errors.amount} placeholder="52000" />
            <Select id="i-source" label="Source *" value={form.source} onChange={set('source')} options={sources} placeholder="Select source" error={errors.source} />
            <Input id="i-date" label="Date *" type="date" value={form.date} onChange={set('date')} error={errors.date} />
          </div>
          <Input id="i-desc" label="Description" value={form.description} onChange={set('description')} placeholder="Optional note" maxLength={500} />
          <div className="flex justify-end gap-2">
            {editingId && (
              <Button type="button" variant="secondary" onClick={() => { setEditingId(null); setForm(emptyForm); }}>
                Cancel
              </Button>
            )}
            <Button type="submit" loading={saving}>
              {editingId ? 'Save changes' : 'Add income'}
            </Button>
          </div>
        </form>

        {/* Source breakdown */}
        <div className="card">
          <h2 className="mb-3 font-semibold">Income by source</h2>
          <SourcePie data={overview?.bySource || []} />
        </div>
      </div>

      {/* History */}
      {loading ? (
        <SkeletonCard lines={5} />
      ) : list.incomes.length === 0 ? (
        <EmptyState icon="income" title="No income recorded yet" message="Add your salary or any other earnings above to set this month's budget." />
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-400 dark:border-ink-800">
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 dark:divide-ink-800">
              {list.incomes.map((income) => (
                <tr key={income._id} className="transition hover:bg-ink-50 dark:hover:bg-ink-800/50">
                  <td className="px-4 py-3 font-medium">{income.title}</td>
                  <td className="px-4 py-3"><Badge>{income.source}</Badge></td>
                  <td className="px-4 py-3 text-ink-500">{formatDate(income.date)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                    +{fmt(income.amount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button onClick={() => startEdit(income)} className="text-xs font-medium text-accent-600 hover:underline dark:text-accent-400">
                      Edit
                    </button>
                    <button onClick={() => setDeleteTarget(income)} className="ml-3 text-xs font-medium text-rose-600 hover:underline dark:text-rose-400">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {list.meta.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-ink-500">
            Page {list.meta.page} of {list.meta.totalPages} · {list.meta.total} entries
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Previous</Button>
            <Button variant="secondary" disabled={page >= list.meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next →</Button>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete this income entry?"
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      >
        “{deleteTarget?.title}” will be removed and your monthly budget will be recalculated.
      </Modal>
    </div>
  );
}
