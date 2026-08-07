/**
 * Autopay page: schedule recurring/future transactions.
 *
 * Each rule chooses between posting automatically on its due date
 * (fixed amounts) or waiting for confirmation (variable bills), which is
 * the per-item toggle in the form.
 */
import { useCallback, useEffect, useState } from 'react';
import { autopayApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { SkeletonCard } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { formatDate } from '../utils/format';
import Icon from '../components/ui/Icon';

const FREQUENCY_LABELS = {
  once: 'One time',
  weekly: 'Every week',
  monthly: 'Every month',
  quarterly: 'Every 3 months',
  yearly: 'Every year',
};

const emptyForm = {
  title: '',
  amount: '',
  type: 'expense',
  frequency: 'monthly',
  nextRunDate: new Date().toISOString().slice(0, 10),
  endDate: '',
  category: '',
  paymentMethod: '',
  source: '',
  autoConfirm: true,
  notes: '',
};

export default function Autopay() {
  useDocumentTitle('Autopay');
  const [data, setData] = useState({ autopays: [], pending: [] });
  const [meta, setMeta] = useState({ frequencies: [], categories: [], paymentMethods: [], sources: [] });
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const { user } = useAuth();
  const toast = useToast();
  const { fmt } = useCurrency();

  useEffect(() => {
    autopayApi.meta().then(setMeta).catch(() => {});
  }, []);

  const refresh = useCallback(() => {
    setLoading(true);
    autopayApi
      .list()
      .then(setData)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(refresh, [refresh]);

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 2) next.title = 'Title must be at least 2 characters';
    if (!form.amount || Number(form.amount) <= 0) next.amount = 'Enter a positive amount';
    if (!form.nextRunDate) next.nextRunDate = 'Pick a start date';
    if (form.type === 'expense') {
      if (!form.category) next.category = 'Pick a category';
      if (!form.paymentMethod) next.paymentMethod = 'Pick a payment method';
    } else if (!form.source) {
      next.source = 'Pick an income source';
    }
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
        type: form.type,
        frequency: form.frequency,
        nextRunDate: form.nextRunDate,
        autoConfirm: form.autoConfirm,
        notes: form.notes.trim(),
      };
      if (form.endDate) payload.endDate = form.endDate;
      if (form.type === 'expense') {
        payload.category = form.category;
        payload.paymentMethod = form.paymentMethod;
      } else {
        payload.source = form.source;
      }
      await autopayApi.create(payload);
      toast.success('Autopay scheduled');
      setForm(emptyForm);
      refresh();
    } catch (err) {
      toast.error(err.errors?.[0]?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async (item) => {
    setBusyId(item.pendingId);
    try {
      await autopayApi.confirm(item.autopayId, item.pendingId);
      toast.success('Payment confirmed and added');
      refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleSkip = async (item) => {
    setBusyId(item.pendingId);
    try {
      await autopayApi.skip(item.autopayId, item.pendingId);
      toast.info('Payment skipped');
      refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (rule) => {
    try {
      await autopayApi.update(rule._id, { active: !rule.active });
      refresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    try {
      await autopayApi.remove(deleteTarget._id);
      toast.success('Autopay deleted');
      setDeleteTarget(null);
      refresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Autopay</h1>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          Schedule recurring payments and income. Fixed amounts post automatically on their due date;
          variable ones wait for your confirmation.
        </p>
      </div>

      {/* Pending approvals */}
      {data.pending.length > 0 && (
        <div className="card border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40">
          <h2 className="font-semibold text-amber-900 dark:text-amber-200">
            {data.pending.length} payment{data.pending.length === 1 ? '' : 's'} awaiting your confirmation
          </h2>
          <ul className="mt-3 space-y-2">
            {data.pending.map((item) => (
              <li key={item.pendingId} className="flex flex-wrap items-center gap-3 rounded-lg bg-white p-3 dark:bg-ink-900">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.title}</p>
                  <p className="text-xs text-ink-500">
                    Due {formatDate(item.dueDate)} · {item.category || item.source}
                  </p>
                </div>
                <span className="font-semibold">{fmt(item.amount)}</span>
                <Button loading={busyId === item.pendingId} onClick={() => handleConfirm(item)}>
                  Confirm
                </Button>
                <Button variant="secondary" disabled={busyId === item.pendingId} onClick={() => handleSkip(item)}>
                  Skip
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Create form */}
      <form onSubmit={handleSubmit} className="card space-y-4" noValidate>
        <h2 className="font-semibold">Schedule a new autopay</h2>

        <div className="flex gap-2">
          {['expense', 'income'].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setForm((f) => ({ ...f, type }))}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                form.type === type
                  ? 'bg-accent-600 text-white'
                  : 'border border-ink-200 text-ink-600 hover:border-ink-300 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800'
              }`}
            >
              <Icon name={type === 'expense' ? 'wallet' : 'income'} size="sm" />
              {type === 'expense' ? 'Payment out' : 'Income in'}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input id="a-title" label="Title *" value={form.title} onChange={set('title')} error={errors.title} placeholder={form.type === 'expense' ? 'Netflix subscription' : 'Monthly salary'} maxLength={100} />
          <Input id="a-amount" label="Amount *" type="number" min="0.01" step="0.01" value={form.amount} onChange={set('amount')} error={errors.amount} placeholder="649" />

          <div>
            <label htmlFor="a-freq" className="label">Repeats *</label>
            <select id="a-freq" className="input" value={form.frequency} onChange={set('frequency')}>
              {meta.frequencies.map((f) => (
                <option key={f} value={f}>{FREQUENCY_LABELS[f] || f}</option>
              ))}
            </select>
          </div>
          <Input id="a-start" label="First / next date *" type="date" value={form.nextRunDate} onChange={set('nextRunDate')} error={errors.nextRunDate} />

          {form.type === 'expense' ? (
            <>
              <Select id="a-cat" label="Category *" value={form.category} onChange={set('category')} options={meta.categories} placeholder="Select category" error={errors.category} />
              <Select id="a-pay" label="Payment method *" value={form.paymentMethod} onChange={set('paymentMethod')} options={meta.paymentMethods} placeholder="Select method" error={errors.paymentMethod} />
            </>
          ) : (
            <Select id="a-src" label="Income source *" value={form.source} onChange={set('source')} options={meta.sources} placeholder="Select source" error={errors.source} />
          )}

          <Input id="a-end" label="Stop after (optional)" type="date" value={form.endDate} onChange={set('endDate')} />
        </div>

        {/* Per-autopay confirmation mode */}
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 p-3 dark:border-ink-700">
          <input type="checkbox" className="mt-1" checked={form.autoConfirm} onChange={set('autoConfirm')} />
          <span className="text-sm">
            <span className="font-medium">Post automatically on the due date</span>
            <span className="block text-ink-500 dark:text-ink-400">
              {form.autoConfirm
                ? 'Best for fixed amounts (Netflix, rent, EMI) — added without asking.'
                : 'Best for variable bills (electricity, phone) — you confirm the real amount each time.'}
            </span>
          </span>
        </label>

        <div className="flex justify-end">
          <Button type="submit" loading={saving}>Schedule autopay</Button>
        </div>
      </form>

      {/* Existing rules */}
      {loading ? (
        <SkeletonCard lines={4} />
      ) : data.autopays.length === 0 ? (
        <EmptyState icon="repeat" title="No scheduled payments" message="Set up your rent, subscriptions, or salary above and they'll be tracked automatically." />
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-400 dark:border-ink-800">
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Repeats</th>
                <th className="px-4 py-3">Next run</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 dark:divide-ink-800">
              {data.autopays.map((rule) => (
                <tr key={rule._id} className={rule.active ? '' : 'opacity-50'}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{rule.title}</p>
                    <p className="text-xs text-ink-400">{rule.category || rule.source}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge>{rule.type === 'income' ? 'Income' : 'Expense'}</Badge>
                  </td>
                  <td className="px-4 py-3 text-ink-500">{FREQUENCY_LABELS[rule.frequency]}</td>
                  <td className="px-4 py-3 text-ink-500">
                    {rule.active ? formatDate(rule.nextRunDate) : 'Paused'}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {rule.autoConfirm ? 'Automatic' : 'Confirm first'}
                  </td>
                  <td className={`px-4 py-3 text-right font-semibold ${rule.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                    {rule.type === 'income' ? '+' : ''}{fmt(rule.amount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button onClick={() => toggleActive(rule)} className="text-xs font-medium text-accent-600 hover:underline dark:text-accent-400">
                      {rule.active ? 'Pause' : 'Resume'}
                    </button>
                    <button onClick={() => setDeleteTarget(rule)} className="ml-3 text-xs font-medium text-rose-600 hover:underline dark:text-rose-400">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete this autopay?"
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      >
        “{deleteTarget?.title}” will stop being scheduled. Transactions it already created are kept.
      </Modal>
    </div>
  );
}
